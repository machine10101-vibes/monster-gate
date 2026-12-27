import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { onEntry } from '../src/world/onEntry.js';
import { DEN_CARDS } from '../src/world/denCards.js';
import { RIFT_CARD, buildRift } from '../src/world/rift.js';
import { buildCave, goThrough } from '../src/world/cave.js';
import { registerCharterSpots } from '../src/world/gatherSite.js';
import { FISHING_CHARTER } from '../src/data/fishingCharter.js';
import { buildVolcanoDen } from '../src/world/volcanoDen.js';
import { buildIceDen } from '../src/world/iceDen.js';
import { buildBudgeNest } from '../src/world/budgeNest.js';
import { buildVarkarnDen } from '../src/world/varkarnDen.js';
import { buildMorrowDen } from '../src/world/morrowgauntDen.js';
import { buildBellwardenDen } from '../src/world/bellwardenDen.js';
import { buildVelthraDen } from '../src/world/velthraDen.js';
import { buildSkyrendDen } from '../src/world/skyrendDen.js';
import { buildQuagmawDen } from '../src/world/quagmawDen.js';
import { buildGrimthreshDen } from '../src/world/grimthreshDen.js';
import { buildSobekarDen } from '../src/world/sobekarDen.js';
import { buildPirateCove } from '../src/world/pirateCove.js';
import { buildSunlessCourt } from '../src/world/sunlessCourt.js';
import { buildTideDen } from '../src/world/tideDen.js';
import { buildDawnThrone, buildHellThrone } from '../src/world/throneHall.js';
import { buildFishingCharterDen } from '../src/world/fishingCharterDen.js';
import { World } from '../src/world/world.js';
import { defaultQuality } from '../src/engine/quality.js';
import { CAS_DENS } from '../src/data/casindoraDens.js';
import { buildCasDen } from '../src/world/casindoraDens.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

/** Every instance that waits for a hunter, by its card. */
const MAKERS = {
  darksycle: buildCave, volcano: buildVolcanoDen, ice: buildIceDen, budge: buildBudgeNest, varkarn: buildVarkarnDen,
  morrowgaunt: buildMorrowDen, bellwarden: buildBellwardenDen, velthra: buildVelthraDen, skyrend: buildSkyrendDen,
  quagmaw: buildQuagmawDen, grimthresh: buildGrimthreshDen, sobekar: buildSobekarDen, piratecove: buildPirateCove,
  sunlesscourt: buildSunlessCourt, tide: buildTideDen, dawnthrone: buildDawnThrone, hellthrone: buildHellThrone,
  charter: buildFishingCharterDen,
};

const ctx = new Proxy({}, {
  get: (t, k) => (k === 'createImageData' ? (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : t[k] ?? (() => ({ addColorStop() {} }))),
  set: (t, k, v) => { t[k] = v; return true; },
});
globalThis.document ??= { createElement: () => ({ width: 1, height: 1, getContext: () => ctx }) };

/** The trees and props the instances share with the open world, as the game makes them. */
const MODELS = (() => {
  const world = new World(defaultQuality());
  world.makeModels();
  return world.models;
})();

function bareWorld() {
  const mat = new THREE.MeshBasicMaterial();
  return {
    group: new THREE.Group(), colliders: [], runeGates: [], lightSpots: [], waterMat: mat,
    mats: { terrain: mat, glow: mat, window: mat, solid: mat, cover: mat },
    models: MODELS,
    circle(x, z, r) { this.colliders.push({ x, z, r }); },
    box(x, z, hw, hd) { this.colliders.push({ x, z, hw, hd }); },
  };
}

test('an instance is only its card until it is asked for, and the same object afterwards', () => {
  let made = 0;
  let prepared = 0;
  const den = onEntry({}, { name: 'Test', outerGate: { x: 1, z: 2 }, contains: () => true }, (world, group) => {
    made++;
    group.add(new THREE.Object3D());
    group.visible = false;
    return { name: 'ignored', group, cool: 9, lights: [1], heightAt: () => 7, prepare: () => prepared++, update: () => 'moved', get minimap() { return 'map'; } };
  });
  const { group } = den;
  assert.equal(den.name, 'Test');
  assert.ok(den.contains(0, 0));
  den.cool = 1.4;
  group.visible = true;
  assert.equal(den.update, undefined, 'nothing to move yet');
  assert.deepEqual([den.opened, made, group.children.length], [false, 0, 0]);
  assert.equal(den.heightAt(0, 0), 7, 'asking about the ground makes it');
  assert.deepEqual([den.opened, made, prepared], [true, 1, 0]);
  den.prepare();
  den.prepare();
  assert.deepEqual([made, prepared], [1, 2]);
  assert.equal(den.group, group);
  assert.equal(group.visible, true, 'what is on screen stays on screen');
  assert.deepEqual([den.name, den.cool, den.minimap, den.update()], ['Test', 1.4, 'map', 'moved']);
  assert.equal(den.wards, undefined, 'what an instance does not have is still missing');
});

test('every card has its maker, and says where a hunter arrives, inside its own map', () => {
  assert.deepEqual(Object.keys(DEN_CARDS).sort(), Object.keys(MAKERS).sort());
  for (const [key, card] of Object.entries({ ...DEN_CARDS, rift: RIFT_CARD })) {
    assert.ok(card.contains(card.spawn.x, card.spawn.z), `${key}: the arrival is in it`);
    assert.ok(!card.contains(card.outside.x, card.outside.z), `${key}: the way out is outside it`);
    assert.ok(card.w > 0 && card.d > 0 && Number.isFinite(card.origin.x + card.origin.z), key);
  }
});

for (const [key, make] of Object.entries({ ...MAKERS, rift: buildRift })) {
  test(`${key}: nothing is made before a hunter goes in, and then it is whole`, () => {
    const world = bareWorld();
    const card = DEN_CARDS[key] || RIFT_CARD;
    const den = onEntry(world, card, make);
    assert.deepEqual([den.opened, den.group.children.length, world.colliders.length, world.runeGates.length], [false, 0, 0, 0]);
    // What the open world asks of it from afar does not make it.
    den.contains(0, 0);
    void [den.name, den.outerGate, den.spawn, den.outside, den.hint, den.interior, den.cool, den.hinted];
    assert.equal(den.opened, false);
    den.prepare();
    assert.equal(den.opened, true);
    assert.ok(den.group.children.length > 0, 'its land is there');
    const { x, z } = card.spawn;
    assert.ok(Number.isFinite(den.heightAt(x, z)), 'there is ground where a hunter arrives');
    assert.ok(den.walkable(x, z), 'and they can stand on it');
    assert.ok(Array.isArray(den.lights));
    for (const field of Object.keys(card)) assert.equal(den[field], card[field], `${field} is the card's`);
  });
}

test('the Deep Mine: World 1 knows its ore from the start, but no rock stands before a hunter goes down', () => {
  const world = bareWorld();
  const mine = buildCasDen(world, CAS_DENS.mine);
  mine.registerNodes();
  assert.ok(world.rockNodes.length > 0);
  const meshes = () => { let n = 0; mine.group.traverse((o) => { if (o.isMesh) n++; }); return n; };
  assert.deepEqual([meshes(), world.colliders.length], [0, 0]);
  for (const n of world.rockNodes) assert.ok(n.root && n.full && n.dead && n.serverId);
});

test('the fishing charter: her spots and her deck are known from the start, her water is not drawn', () => {
  const world = bareWorld();
  const mat = new THREE.MeshBasicMaterial();
  Object.assign(world, { fishSpots: [], fishMats: { rod: mat, net: mat, harpoon: mat }, fishGeo: new THREE.PlaneGeometry(), heightAt: () => 0 });
  world.fishingCharter = onEntry(world, DEN_CARDS.charter, buildFishingCharterDen);
  registerCharterSpots(world);
  const den = world.fishingCharter;
  const { x, z } = FISHING_CHARTER.returnCaptain;
  assert.equal(den.heightAt(x, z), FISHING_CHARTER.deckY, 'the captain has a deck to stand on');
  assert.ok(world.fishSpots.length > 0);
  assert.ok(world.fishSpots.every((s) => s.mesh === null));
  assert.deepEqual([den.opened, den.group.children.length], [false, 0]);
  den.prepare();
  for (const s of world.fishSpots) assert.equal(s.mesh.parent, den.group);
  assert.equal(den.heightAt(x, z), FISHING_CHARTER.deckY);
});

test('every way through a gate is covered, and an instance is made only behind it', () => {
  const steps = [];
  const waiting = [];
  const vec = { x: 1, y: 2, z: 3, set() {} };
  const den = { name: 'Test Den', opened: false, spawn: { x: 0, z: 0 }, heightAt: () => 0, banner: ['', ''], group: { visible: false } };
  const w = { realm: 'over', group: {}, showDen: () => { steps.push('made'); den.opened = true; } };
  const game = {
    world: w, player: { pos: vec }, cam: {}, sky: {}, monsters: [], snapCamera() {},
    hud: { setArea() {}, banner() {}, toast() {} }, mmo: { online: true }, worldView: { status: 'online' },
  };
  const cover = (name) => { steps.push(`cover ${name}`); return () => steps.push('uncover'); };
  const painted = (then) => waiting.push(then);
  goThrough(game, den, cover, painted);
  assert.deepEqual(steps, ['cover Test Den'], 'the page is up before anything is made');
  assert.equal(w.entering, den, 'the gate takes nobody a second time meanwhile');
  waiting.shift()();
  assert.deepEqual([steps, w.realm, w.entering], [['cover Test Den', 'made'], 'cave', null]);
  waiting.shift()();
  assert.equal(steps.at(-1), 'uncover');
  w.realm = 'over';
  goThrough(game, den, cover, painted);
  assert.deepEqual([steps.filter((s) => s.startsWith('cover')).length, w.realm], [2, 'over'], 'the Gate comes up for one that is ready too');
  waiting.shift()();
  waiting.shift()();
  assert.deepEqual([w.realm, steps.at(-1)], ['cave', 'uncover']);
  // World 1 moved the hunter while the page went up: nothing is made, and the page still goes.
  den.opened = false;
  w.realm = 'over';
  goThrough(game, den, cover, painted);
  w.realm = 'rift';
  waiting.shift()();
  waiting.shift()();
  assert.deepEqual([w.realm, w.entering, steps.at(-1)], ['rift', null, 'uncover']);
});

test('the page stays up until the graphics card is ready for the instance, and goes even if that fails', async () => {
  for (const fails of [false, true]) {
    let ready;
    let up = true;
    const den = { name: 'Test Den', opened: false, spawn: { x: 0, z: 0 }, heightAt: () => 0, banner: ['', ''], group: { visible: false } };
    const game = {
      world: { realm: 'over', group: {}, showDen: () => { den.opened = true; } }, player: { pos: { x: 1, y: 2, z: 3, set() {} } }, cam: {}, sky: {}, monsters: [], snapCamera() {},
      hud: { setArea() {}, banner() {}, toast() {} }, mmo: { online: true }, worldView: { status: 'online' },
      prepareLook: () => new Promise((yes, no) => { ready = fails ? no : yes; }),
    };
    goThrough(game, den, () => () => { up = false; }, (then) => then());
    assert.deepEqual([game.world.realm, up], ['cave', true]);
    ready();
    await new Promise((r) => setTimeout(r));
    assert.equal(up, false);
  }
});

test('the world makes no instance itself, and plants no instance monster in the open world', () => {
  const w = src('../src/world/world.js');
  for (const make of Object.values(MAKERS)) assert.ok(!w.includes(`${make.name}(this)`), make.name);
  assert.doesNotMatch(w, /build(Cave|DawnThrone|HellThrone|Rift)\(this\)/);
  assert.doesNotMatch(src('../src/entities/monsters.js'), /spawn\('darksycledragon', w\.cave/);
});
