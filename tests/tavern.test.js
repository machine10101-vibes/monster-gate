import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { HIRELINGS, HIRE_PRICE, TAVERN } from '../src/data/hirelings.js';
import { gearById } from '../src/data/catalog.js';
import { GroupFinder } from '../src/systems/groupFinder.js';
import { Hirelings } from '../src/systems/hirelings.js';
import { Progress } from '../src/systems/progress.js';
import { TAVERN_SIZE, hireSpot, keeperSpot, placeTavern } from '../src/world/tavern.js';

/* ---------- the building ---------- */

/** Enough of a world to stand a tavern in: it records colliders and takes meshes. */
function fakeWorld() {
  return {
    boxes: [], circles: [], marks: [], lightSpots: [], mapRoofs: [],
    mats: { solid: new THREE.MeshBasicMaterial(), glow: new THREE.MeshBasicMaterial(), window: new THREE.MeshBasicMaterial() },
    group: new THREE.Group(),
    heightAt: () => 3,
    box(x, z, hw, hd) { this.boxes.push({ x, z, hw, hd }); },
    circle(x, z, r) { this.circles.push({ x, z, r }); },
    occupy(x, z, r) { this.marks.push({ x, z, r }); },
  };
}
const blocked = (w, x, z, r = 0.32) => w.boxes.some((b) => Math.abs(x - b.x) < b.hw + r && Math.abs(z - b.z) < b.hd + r) || w.circles.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + r);

test('a hunter can walk in at the door, at every quarter turn, and up to the keeper and all five for hire', () => {
  for (const q of [0, 1, 2, 3]) {
    const site = { ...TAVERN, x: 100, z: 50, rot: q * Math.PI / 2 };
    const w = fakeWorld();
    const hall = placeTavern(w, site);
    for (const h of HIRELINGS) { const s = hireSpot(h.id, site); w.circle(s.x, s.z, 0.4); }
    // Every spot that can be reached from outside the door, a quarter of a metre at a time.
    const key = (x, z) => `${Math.round(x * 4)}:${Math.round(z * 4)}`;
    const seen = new Map([[key(hall.door.x, hall.door.z), hall.door]]);
    for (const at of seen.values()) for (const [dx, dz] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) {
      const [x, z] = [at.x + dx, at.z + dz];
      if (seen.has(key(x, z)) || blocked(w, x, z) || (!hall.inside(x, z) && Math.hypot(x - hall.door.x, z - hall.door.z) > 1.5)) continue;
      seen.set(key(x, z), { x, z });
    }
    const near = (s) => Math.min(...[...seen.values()].map((p) => Math.hypot(p.x - s.x, p.z - s.z)));
    assert.ok(near(keeperSpot(site)) < 2.4, `the keeper can be spoken to, turn ${q}`);
    for (const h of HIRELINGS) {
      const s = hireSpot(h.id, site);
      assert.ok(hall.inside(s.x, s.z), `${h.name} stands inside, turn ${q}`);
      assert.ok(!w.boxes.some((b) => Math.abs(s.x - b.x) < b.hw + 0.3 && Math.abs(s.z - b.z) < b.hd + 0.3), `${h.name} stands in nothing, turn ${q}`);
      assert.ok(near(s) < 1.1, `${h.name} can be walked up to, turn ${q}`);
      assert.ok(hall.floorAt(s.x, s.z) > hall.floorAt(site.x, site.z), `${h.name} stands on the step, turn ${q}`);
    }
    assert.ok(hall.roof, 'the roof is its own piece, to lift off');
    assert.equal(hall.floorAt(site.x + TAVERN_SIZE.w, site.z), null);
  }
});

test('World 1 hires from anywhere in the room', () => {
  for (const h of HIRELINGS) { const s = hireSpot(h.id); assert.ok(Math.hypot(s.x - TAVERN.x, s.z - TAVERN.z) + 3.4 < TAVERN.reach, h.name); }
  const k = keeperSpot();
  assert.ok(Math.hypot(k.x - TAVERN.x, k.z - TAVERN.z) + 3.4 < TAVERN.reach);
});

/* ---------- the hunter's own side ---------- */

/** A signed-in hunter with a bag, and a World 1 that answers as `reply` says. */
function client({ crafted = {}, hires = {}, gold = 1000, reply = () => ({ ok: true }) } = {}) {
  const progress = new Progress();
  progress.save = () => {};
  Object.assign(progress.data, { crafted: { ...crafted }, armor: {}, weapon: null, upgrades: {}, enchants: {} });
  const said = [];
  const sent = [];
  const game = { progress, gold, hud: { toast: (m) => said.push(m) }, worldGold(n) { this.gold += n; }, journal: { persist() {} } };
  const mmo = { game, marketReady: true, flushSpend() {}, send: async (type, body) => { sent.push({ type, ...body }); return reply(body, type); } };
  const book = mmo.hirelings = new Hirelings(mmo);
  book.onWelcome({ hirelings: true, you: { hires } });
  return { book, mmo, game, progress, said, sent };
}
const HIRED = { gunnhild: { xp: 5_000_000, at: 1, gear: {} } };
const has = (c, id) => !!c.progress.data.crafted[id];

test('hiring pays what World 1 took, and asks for nothing the purse has not', async () => {
  const c = client({ reply: () => ({ ok: true, paid: HIRE_PRICE }) });
  assert.equal(await c.book.hire('gunnhild'), true);
  assert.equal(c.game.gold, 1000 - HIRE_PRICE);
  assert.deepEqual(c.sent, [{ type: 'hire_take', hire: 'gunnhild' }]);
  const poor = client({ gold: HIRE_PRICE - 1 });
  assert.equal(await poor.book.hire('gunnhild'), false);
  assert.equal(poor.sent.length, 0);
});

test('a piece given leaves the bag with its upgrade, and the one they had comes back with its own', async () => {
  const c = client({ crafted: { steelsword: true }, hires: { gunnhild: { ...HIRED.gunnhild, gear: { weapon: { id: 'ironsword', up: 2, en: 'ember' } } } } });
  c.progress.data.upgrades = { steelsword: 3 };
  assert.deepEqual(c.book.fitting('gunnhild', 'weapon').map((r) => r.gear.id), ['steelsword']);
  assert.equal(await c.book.equip('gunnhild', 'weapon', 'steelsword'), true);
  assert.deepEqual(c.sent, [{ type: 'hire_gear', hire: 'gunnhild', slot: 'weapon', give: 'steelsword', up: 3 }]);
  assert.equal(has(c, 'steelsword'), false);
  assert.equal(has(c, 'ironsword'), true);
  assert.deepEqual(c.progress.data.upgrades, { ironsword: 2 });
  assert.deepEqual(c.progress.data.enchants, { ironsword: 'ember' });
  assert.equal(c.progress.data.hirePending, undefined);
});

test('a refusal gives the piece straight back; a silence is settled by the next welcome, either way', async () => {
  const no = client({ crafted: { steelsword: true }, hires: HIRED, reply: () => ({ ok: false, code: 'refused', message: 'No.' }) });
  assert.equal(await no.book.equip('gunnhild', 'weapon', 'steelsword'), false);
  assert.equal(has(no, 'steelsword'), true);
  assert.ok(no.said.includes('No.'));

  for (const went of [true, false]) {
    const c = client({ crafted: { steelsword: true }, hires: HIRED, reply: () => ({ ok: false, code: 'timeout' }) });
    await c.book.equip('gunnhild', 'weapon', 'steelsword');
    assert.equal(has(c, 'steelsword'), false, 'nobody knows yet');
    assert.equal(await c.book.equip('gunnhild', 'helm', null), false);
    // A level gained meanwhile says nothing of it.
    c.book.onFrame({ type: 'hire_state', hires: HIRED });
    assert.equal(has(c, 'steelsword'), false);
    c.book.onWelcome({ hirelings: true, you: { hires: { gunnhild: { ...HIRED.gunnhild, gear: went ? { weapon: { id: 'steelsword' } } : {} } } } });
    assert.equal(has(c, 'steelsword'), !went, went ? 'they have it' : 'it came back');
    assert.equal(c.progress.data.hirePending, undefined);
  }
});

test('what they cannot use, or would double, or the bag cannot take, is never sent', async () => {
  const wand = client({ crafted: { apprenticewand: true }, hires: HIRED });
  assert.equal(await wand.book.equip('gunnhild', 'weapon', 'apprenticewand'), false);
  assert.deepEqual(wand.book.fitting('gunnhild', 'weapon'), []);
  const twice = client({ crafted: { ironsword: true }, hires: { gunnhild: { ...HIRED.gunnhild, gear: { weapon: { id: 'ironsword' } } } } });
  assert.equal(await twice.book.equip('gunnhild', 'weapon', null), false);
  const full = client({ hires: { gunnhild: { ...HIRED.gunnhild, gear: { weapon: { id: 'ironsword' } } } } });
  full.progress.fitsBag = () => false;
  assert.equal(await full.book.equip('gunnhild', 'weapon', null), false);
  for (const c of [wand, twice, full]) assert.equal(c.sent.length, 0);
  assert.ok(gearById('steelsword') && gearById('ironsword') && gearById('apprenticewand'));
});

test('the hired are queued with their hunter, only as many as the party leaves places for', () => {
  const c = client({ hires: { gunnhild: HIRED.gunnhild, ashdown: HIRED.gunnhild } });
  const out = [];
  Object.assign(c.mmo, { you: { id: 'me' }, ws: { readyState: 1 }, sendPvp: (type, data) => { out.push({ type, ...data }); return true; } });
  const finder = new GroupFinder(c.mmo);
  finder.choices = { roles: ['dps'], kind: 'quick', instances: ['tide'], hires: [] };
  finder.choicesOf = finder.keptAt;
  for (const id of ['gunnhild', 'ashdown', 'thornby']) finder.bring(id);
  assert.deepEqual(finder.chosen().hires, ['gunnhild', 'ashdown'], 'nobody who has not been hired');
  finder.queue();
  assert.deepEqual(out.at(-1).hires, ['gunnhild', 'ashdown']);
  c.game.social = { snapshot: () => ({ party: { leader: 'me', members: [{}, {}, {}] } }) };
  assert.deepEqual(finder.chosen().hires, ['gunnhild'], 'three hunters leave one place');
  c.game.social = { snapshot: () => ({ party: { leader: 'other', members: [{}, {}] } }) };
  assert.deepEqual(finder.chosen().hires, [], 'the leader brings theirs');
  finder.queue();
  assert.equal(out.at(-1).hires, undefined);
});
