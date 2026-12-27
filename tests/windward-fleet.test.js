import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER as C } from '../src/data/fishingCharter.js';
import { CHARTER_SOLID } from '../src/world/fishingCharterDen.js';
import { CHARTER_LAMPS, CHARTER_VESSEL, buildCharterVessel, buildFishCrates, buildFishingCutter, buildMooringLine, buildNetRack, buildPierPiece, buildPotStack, buildRopeCoil, buildSkiff, fishingCutter, pierLamps } from '../src/world/windwardModels.js';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const box = (parts) => {
  const b = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity, verts: 0 };
  for (const p of parts) {
    const bb = p.geo.boundingBox;
    b.x0 = Math.min(b.x0, bb.min.x); b.x1 = Math.max(b.x1, bb.max.x);
    b.y0 = Math.min(b.y0, bb.min.y); b.y1 = Math.max(b.y1, bb.max.y);
    b.z0 = Math.min(b.z0, bb.min.z); b.z1 = Math.max(b.z1, bb.max.z);
    b.verts += p.geo.attributes.position.count;
  }
  return b;
};
const kinds = (parts) => new Set(parts.map((p) => p.kind));

test('a moored cutter is a planked hull with a mast, lit windows and lanterns', () => {
  const parts = buildFishingCutter({ scheme: 'red' });
  const b = box(parts);
  assert.ok(kinds(parts).has('solid') && kinds(parts).has('glow') && kinds(parts).has('window'));
  // 12.5 m of hull and a bowsprit forward of it, 4 m of beam, a keel under the water and a mast well above the deck.
  assert.ok(b.x1 - b.x0 > 14 && b.x1 - b.x0 < 17, `length ${b.x1 - b.x0}`);
  assert.ok(b.z1 - b.z0 > 4 && b.z1 - b.z0 < 5.2, `beam ${b.z1 - b.z0}`);
  assert.ok(b.y0 < -0.7 && b.y1 > 8, `keel ${b.y0}, truck ${b.y1}`);
  // Detailed, but not so heavy that three of them weigh on a tablet.
  assert.ok(b.verts > 30000 && b.verts < 140000, `vertices ${b.verts}`);
});

test('the fleet builds each cutter once, and the crossing cutter carries her sails', () => {
  assert.equal(fishingCutter('blue'), fishingCutter('blue'));
  assert.notEqual(fishingCutter('blue'), fishingCutter('red'));
  const set = box(fishingCutter('blue', 'set'));
  // The crossing stands the hunter on a deck 1.6 above the water of a 19 m hull.
  assert.ok(set.x1 - set.x0 > 21 && set.y1 > 13, `under sail ${set.x1 - set.x0} x ${set.y1}`);
  const stage = src('src/world/voyageStage.js');
  assert.match(stage, /fishingCutter\('blue', 'set'\)/);
  assert.match(stage, /this\.deck = \{ hunter: \[6\.6, 1\.62, -0\.5\]/);
  assert.doesNotMatch(stage, /makeFishingVessel/);
});

test('the charter vessel carries the walkable deck, level, with her gear clear of every fishing stand', () => {
  const V = CHARTER_VESSEL;
  const parts = buildCharterVessel();
  const b = box(parts);
  assert.ok(b.x1 - b.x0 > V.L && b.z1 - b.z0 >= V.B, 'hull as long and as wide as declared');
  // The working deck is as long as the charter's walkable rectangle, and the rail stands outside it.
  assert.equal(V.work.x1 - V.work.x0, C.deck.z1 - C.deck.z0);
  assert.equal(V.work.hz * 2, C.deck.x1 - C.deck.x0);
  assert.ok(V.B / 2 > V.work.hz);
  // The deck must land on the voxel grid, or hunters would hover over it or sink into it.
  assert.equal((V.deck / 0.25) % 1, 0);
  // Her gear as the den lays it on the charter's deck, bow north.
  const originZ = (C.deck.z0 + C.deck.z1) / 2 + (V.work.x0 + V.work.x1) / 2;
  const solid = CHARTER_SOLID;
  assert.equal(solid.length, V.solid.length);
  const blocked = (x, z, pad = 0.6) => solid.some((r) => x > r.x0 - pad && x < r.x1 + pad && z > r.z0 - pad && z < r.z1 + pad);
  for (const r of solid) assert.ok(r.x0 > C.deck.x0 && r.x1 < C.deck.x1 && r.z0 > C.deck.z0 && r.z1 < C.deck.z1, 'gear stands on the deck');
  assert.ok(!blocked(C.spawn.x, C.spawn.z, 1), 'the arrival spot is clear');
  assert.ok(!blocked(C.returnCaptain.x, C.returnCaptain.z, 1), 'Captain Mera stands clear');
  for (const s of CHARTER_FISH_SPOTS) assert.ok(!blocked(s.standX, s.standZ), `${s.id} can be stood at`);
  // A way round the gear on both sides, wider than a hunter.
  for (const r of solid) assert.ok(r.x0 - C.deck.x0 > 2.5 && C.deck.x1 - r.x1 > 2.5);
  // The hull stays inside the charter's own realm.
  assert.ok(originZ - V.L / 2 - 5 > C.oz && originZ + V.L / 2 + 2 < C.oz + C.d);
  assert.equal(CHARTER_LAMPS.length, 6);
  const den = src('src/world/fishingCharterDen.js');
  assert.match(den, /buildCharterVessel\(\)/);
  assert.doesNotMatch(den, /boat\.scale\.set|makeFishingVessel/);
});

test('a pier length is 6 m of planks on piles down to the sea bed, its deck top at the origin', () => {
  for (const opts of [{}, { berth: -1, tie: [true, false] }, { berth: 1 }, { head: true }, { shore: true }]) {
    const b = box(buildPierPiece(opts));
    assert.ok(Math.abs(b.x0 + 3) < 0.2 && Math.abs(b.x1 - 3) < 0.3, `6 m long ${JSON.stringify(opts)}: ${b.x0}..${b.x1}`);
    assert.ok(b.y0 < -3.5, 'piles reach the bed');
    assert.ok(b.z1 - b.z0 > 4, 'wider than the walkway, with the piles outside it');
  }
  assert.ok(kinds(buildPierPiece({ head: true })).has('glow'), 'the head carries lit lamps');
  assert.equal(pierLamps({ head: true }).length, 2);
  assert.equal(pierLamps({ shore: true }).length, 2);
  assert.equal(pierLamps({}).length, 0);
});

test("the quay's clutter, the tender and the mooring lines build", () => {
  for (const parts of [buildPotStack(1), buildFishCrates(1), buildNetRack(1), buildRopeCoil(1), buildSkiff('red'), buildMooringLine(2.4, 0.3, 0.25)]) {
    assert.ok(Array.isArray(parts) && parts.length && parts[0].geo.attributes.position.count > 100);
  }
  const line = box(buildMooringLine(2.4, 0.3, 0.25));
  assert.ok(line.x1 > 2.3 && line.x1 < 2.6 && line.y1 > 0.25, 'a line runs its length and rises to the rail');
});

test("Windward Haven's piers keep their walkways and are laid from pier lengths", () => {
  const village = src('src/world/fishingVillage.js');
  // The three walkable rectangles World 1's hunters already stand on.
  for (const z of ['-495.5, z1: -491.5', '-479.5, z1: -475.5', '-463.5, z1: -459.5']) assert.ok(village.includes(`x0: 673, x1: 715, z0: ${z}, y: 1.4`), z);
  assert.match(village, /buildPierPiece|piece\(opts\)/);
  assert.match(village, /fishingCutter\(dock\.cutter\)/);
  assert.match(village, /buildMooringLine\(/);
  assert.doesNotMatch(village, /BoxGeometry|CylinderGeometry|PlaneGeometry/);
  // The charter's departure and return spots are on the middle pier, clear of the goods stood on it.
  for (const p of [C.departure, C.return]) assert.ok(p.x > 673 && p.x < 715 && p.z > -479.5 && p.z < -475.5);
  const clutter = [...village.matchAll(/\[(\d), ([\d.]+), (-?1), '(\w+)'/g)].map((m) => ({ pier: +m[1], along: +m[2] }));
  assert.ok(clutter.length >= 10);
  for (const c of clutter) {
    assert.ok(c.along > 6 && c.along < 40, 'goods stand on the planks, off the landward arch and the head');
    if (c.pier === 1) assert.ok(Math.abs(673 + c.along - C.departure.x) > 3, 'the boarding spot is clear');
  }
});

test('the shared rowboat floats on her waterline, turns keel-up on the ground, and resizes for other shores', async () => {
  const { buildRowboat } = await import('../src/world/windwardModels.js');
  const up = box(buildRowboat());
  assert.ok(up.x1 - up.x0 > 4 && up.x1 - up.x0 < 4.6, `length ${up.x1 - up.x0}`);
  assert.ok(up.z1 - up.z0 > 1.5 && up.z1 - up.z0 < 2, `beam ${up.z1 - up.z0}`);
  assert.ok(up.y0 < -0.2 && up.y0 > -0.4 && up.y1 > 0.5, `keel ${up.y0}, sheer ${up.y1}`);
  const over = box(buildRowboat({ upturned: true, scheme: 'sky' }));
  // Keel-up she rests on the ground, with the oars laid on the sand outside her beam.
  assert.ok(Math.abs(over.y0) < 0.07 && over.y1 > 0.8, `rests at ${over.y0}, keel ${over.y1}`);
  assert.ok(over.z1 - over.z0 > up.z1 - up.z0);
  const big = box(buildRowboat({ scale: 1.6, lift: 0.3, alongZ: true }));
  assert.ok(big.z1 - big.z0 > 6.4 && big.x1 - big.x0 < 3.4, 'turned along z and scaled');
  assert.ok(Math.abs(big.y0 - (up.y0 * 1.6 + 0.3)) < 0.01);
  assert.ok(up.verts < 60000, `${up.verts} vertices`);
});

test('every shore draws the shared rowboat, at full detail', async () => {
  const { buildRowboats } = await import('../src/world/jungleModels.js');
  const [beached, upturned] = buildRowboats();
  // Faces of one plank are drawn as one, so a boat at full detail takes fewer corners than it has voxels' faces.
  assert.ok(box(beached).verts > 12000 && box(upturned).verts > 12000, 'not averaged down');
  assert.doesNotMatch(src('src/world/jungleModels.js'), /setLod\('rowboat'/);
  const town = await import('../src/world/casindoraTownModels.js');
  const tb = box(town.buildRowboat(1));
  assert.ok(tb.z1 - tb.z0 > 5.2 && tb.z1 - tb.z0 < 6.2, 'Casindora boats lie along z');
  const fal = await import('../src/world/falenstineModels.js');
  const fb = box(fal.buildBoat());
  assert.ok(fb.x1 - fb.x0 > 6.4 && fb.x1 - fb.x0 < 7.4, `Falenstine boat ${fb.x1 - fb.x0}`);
});

test('Pirate Shore piers are full-detail lengths with lamps where the lights burn, and a railed fishing stage', async () => {
  const { buildPierStage } = await import('../src/world/windwardModels.js');
  const { PIER_PIECE } = await import('../src/world/jungleShips.js');
  assert.deepEqual([PIER_PIECE.len, PIER_PIECE.wid], [8, 3.4]);
  const plain = buildPierPiece({ ...PIER_PIECE });
  const lamp = buildPierPiece({ ...PIER_PIECE, lamp: 1 });
  assert.ok(!kinds(plain).has('glow') && kinds(lamp).has('glow'));
  const pb = box(plain);
  assert.ok(Math.abs(pb.x1 - pb.x0 - 8) < 0.3 && pb.y0 < -3.4);
  // The lamp's light sits on its glowing panes.
  const [[lx, ly, lz]] = pierLamps({ ...PIER_PIECE, lamp: 1 });
  const g = box(lamp.filter((p) => p.kind === 'glow'));
  assert.ok(lx > g.x0 - 0.3 && lx < g.x1 + 0.3 && ly > g.y0 - 0.3 && ly < g.y1 + 0.3 && lz > g.z0 - 0.5 && lz < g.z1 + 0.5, 'lamp light at the lantern');
  const stage = buildPierStage({ size: 10, gate: 3.4, drop: 3.6, waterline: -0.65 });
  const sb = box(stage);
  assert.ok(sb.x1 - sb.x0 > 10 && sb.x1 - sb.x0 < 11.6 && sb.z1 - sb.z0 > 10 && sb.z1 - sb.z0 < 11.6);
  assert.ok(kinds(stage).has('glow'));
  assert.ok(sb.verts < 180000, `${sb.verts} vertices`);
  const jungle = src('src/world/jungle.js');
  assert.match(jungle, /pierLamps\(\{ \.\.\.PIER_PIECE/);
  assert.doesNotMatch(src('src/world/jungleShips.js'), /L\('pier/);
});
