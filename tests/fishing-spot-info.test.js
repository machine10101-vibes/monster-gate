import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPOT_CLICK_RANGE, SPOT_INFO_RANGE, spotInfo, spotUnderRay } from '../src/systems/fishFeel.js';
import { Gathering } from '../src/systems/gather.js';
import { FISH_SPOTS, RIVER_SPOTS } from '../src/world/gatherSite.js';
import { CHARTER_FISH_SPOTS, FISHING_CHARTER } from '../src/data/fishingCharter.js';
import { CAS_FISH_SPOTS } from '../src/data/casindoraFishing.js';
import { WINDWARD_FISH_SPOTS } from '../src/data/windwardFishing.js';

// The owner: every fishing hole has its text, and none shows it until the player clicks the hole.

const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

/** A click ray from a camera behind and above the hunter, through a point. */
function rayTo(x, y, z, from = { x: x + 9, y: y + 12, z: z + 9 }) {
  const d = { x: x - from.x, y: y - from.y, z: z - from.z };
  const l = Math.hypot(d.x, d.y, d.z);
  return { origin: from, direction: { x: d.x / l, y: d.y / l, z: d.z / l } };
}

function bench(spots, { level = 99, tools = true, den = null } = {}) {
  const plates = new Map();
  const charter = {};
  const game = {
    started: true, uiBlocking: false, time: 0,
    player: { pos: { x: 0, y: 0, z: 0 }, dead: false, state: 'idle' },
    world: { fishSpots: spots, onDock: () => true, fishingCharter: charter, den: den === 'charter' ? charter : null },
    progress: { level: () => level },
    journal: { hasTool: () => tools },
    audio: { select() {} },
    screenOf: () => [10, 10, true],
    hud: { plate: (id, html) => plates.set(id, html), placePlate() {}, removePlate: (id) => plates.delete(id) },
  };
  const g = Object.create(Gathering.prototype);
  Object.assign(g, { game, session: null, near: null, spotShown: null, fires: [], woodHinted: true });
  g.flushDrops = g.updateFlyers = g.updateFires = () => {};
  const stand = (s) => Object.assign(game.player.pos, { x: s.standX ?? s.x, y: s.standY ?? 0, z: s.standZ ?? s.z });
  return { g, game, plates, stand };
}

const every = [
  ...FISH_SPOTS.map((s) => ({ ...s, y: 0.35 })),
  ...RIVER_SPOTS.map((s) => ({ ...s, y: 0.35, standY: 0.6 })),
  ...CHARTER_FISH_SPOTS.map((s) => ({ ...s, site: 'charter', y: FISHING_CHARTER.waterY, standY: FISHING_CHARTER.waterY + 0.5 })),
  ...CAS_FISH_SPOTS.map((s) => ({ ...s, site: `cas-${s.water}` })),
  ...WINDWARD_FISH_SPOTS.map((s) => ({ ...s, site: 'windward' })),
];

test('no fishing hole anywhere shows text on walking up, and every one does on a click', () => {
  const { g, plates, stand } = bench(every, { den: 'charter' });
  for (const s of every) {
    g.spotShown = null;
    stand(s);
    g.update(0.016);
    assert.equal(g.near?.node ? every.includes(g.near.node) : false, true, `${s.title} can still be fished with F`);
    assert.equal(plates.size, 0, `${s.title} is quiet until clicked`);
    assert.equal(g.clickSpot(rayTo(s.x, s.y, s.z)), true);
    g.update(0.016);
    assert.equal(g.spotShown, s);
    assert.match(plates.get('fishspot'), /^[^<]+<small>F · (catch|fish for) .+<\/small>$/, s.title);
    assert.equal(g.near.node, s, `F fishes the clicked hole: ${s.title}`);
  }
});

test('the text goes when the hunter walks off, starts fishing or opens a panel', () => {
  const s = every[5];
  const { g, game, plates, stand } = bench([s]);
  const show = () => { stand(s); g.session = null; g.clickSpot(rayTo(s.x, s.y, s.z)); g.updateSpotShown(); assert.equal(plates.has('fishspot'), true); };
  show();
  game.player.pos.x = s.x + SPOT_INFO_RANGE + 1;
  g.updateSpotShown();
  assert.equal(plates.has('fishspot'), false);
  assert.equal(g.spotShown, null);
  show();
  g.session = { kind: 'rod' };
  g.updateSpotShown();
  assert.equal(plates.has('fishspot'), false);
  assert.equal(g.clickSpot(rayTo(s.x, s.y, s.z)), false, 'a click while fishing is not a question');
  show();
  game.uiBlocking = true;
  g.updateSpotShown();
  assert.equal(plates.has('fishspot'), false);
});

test('a hole too far to fish, resting or locked still says so', () => {
  const ok = { ok: true, text: 'F · catch trout' };
  assert.equal(spotInfo(ok), 'F · catch trout');
  assert.equal(spotInfo(ok, { reach: false }), 'Catch trout · walk to the edge');
  assert.equal(spotInfo(ok, { ready: false, reach: false }), 'Fished out · back soon');
  assert.equal(spotInfo({ ok: false, text: 'Needs Fishing Lv 40' }, { reach: false }), 'Needs Fishing Lv 40');
});

test('a click counts on the water only, near the hunter, and picks the hole under it', () => {
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 3, y: 0, z: 0 };
  const hunter = { x: 0, z: 4 };
  assert.equal(spotUnderRay([a, b], rayTo(0.4, 0, 0), hunter), a);
  assert.equal(spotUnderRay([a, b], rayTo(2.8, 0, 0), hunter), b);
  assert.equal(spotUnderRay([a, b], rayTo(0, 0, 6), hunter), null);
  assert.equal(spotUnderRay([a], rayTo(0, 0, 0), { x: 0, z: SPOT_CLICK_RANGE + 1 }), null);
  // First person, low over the water.
  assert.equal(spotUnderRay([a], rayTo(0, 0.4, 0, { x: 0, y: 1.6, z: 8 }), hunter), a);
  // Pointing up at the sky, away from the hole.
  assert.equal(spotUnderRay([a], rayTo(0, 30, -5, { x: 0, y: 1.6, z: 8 }), hunter), null);
});

test('charter holes answer only aboard', () => {
  const s = every.find((e) => e.site === 'charter');
  const { g, stand } = bench([s]);
  stand(s);
  assert.equal(g.clickSpot(rayTo(s.x, s.y, s.z)), false);
});

test('mouse clicks and taps both reach the holes, and reading one is not a swing outside a fight', () => {
  assert.match(main, /this\.spotClicked = this\.gather\.clickSpot\(this\.ray\.ray\)/);
  assert.match(main, /hit\?\.kind !== 'monster'/);
  assert.match(main, /const readSpot = this\.spotClicked && !this\.targeting\.attackTarget\(\)/);
});
