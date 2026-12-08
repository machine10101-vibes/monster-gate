import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GEAR } from '../src/data/catalog.js';
import { BOW_KINDS, bowXp, craftSkillOf, isFletchedBow } from '../src/data/bowyer.js';
import { Progress } from '../src/systems/progress.js';
import { GOODS, xpForLevel } from '../src/data/gathering.js';
import { aimArrow, arrowGeometry, buildArrowMesh } from '../src/systems/arrowMesh.js';

const bows = GEAR.filter((g) => isFletchedBow(g) && !g.found && Object.keys(g.recipe || {}).length > 0);

function hunter({ smithing = 1, fletching = 1 } = {}) {
  const pr = new Progress();
  pr.data.xp = { ...(pr.data.xp || {}), smithing: xpForLevel(smithing), fletching: xpForLevel(fletching) };
  return pr;
}

test('short and long bows are made by fletching; crossbows and everything else by smithing', () => {
  assert.deepEqual(BOW_KINDS, ['shortbow', 'longbow']);
  assert.ok(bows.length >= 20, String(bows.length));
  assert.ok(bows.some((g) => g.wtype === 'shortbow') && bows.some((g) => g.wtype === 'longbow'), 'short and long bows');
  for (const g of bows) assert.equal(craftSkillOf(g), 'fletching', g.id);
  const xbow = GEAR.find((g) => g.wtype === 'crossbow' && !g.found);
  assert.equal(craftSkillOf(xbow), 'smithing');
  assert.equal(craftSkillOf(GEAR.find((g) => g.wtype === 'onesword' && !g.found)), 'smithing');
});

test('a bow shows and unlocks at its Fletching level, whatever the Smithing', () => {
  const g = bows.find((b) => b.reqSmith > 5);
  const need = g.reqSmith;
  assert.equal(hunter({ smithing: 99, fletching: need - 1 }).smithKnown(g), false, 'Smithing does not open a bow');
  assert.equal(hunter({ smithing: 1, fletching: need }).smithKnown(g), true);
  assert.equal(hunter({ smithing: 99, fletching: need - 1 }).craftLock(g), `fletch:${need}`);
  assert.equal(hunter({ smithing: 99, fletching: need - 1 }).canCraft(g), false);
});

test('making a bow spends its recipe and pays Fletching experience, not Smithing', () => {
  const g = bows[0];
  const pr = hunter({ fletching: g.reqSmith });
  for (const [id, n] of Object.entries(g.recipe)) {
    if (GOODS[id]) pr.data.goods[id] = n;
    else pr.data.materials[id] = n;
  }
  const smithXp = pr.xp('smithing');
  const fletchXp = pr.xp('fletching');
  assert.equal(pr.craftLock(g), '');
  assert.equal(pr.craft(g.id), true);
  assert.ok(pr.crafted(g.id));
  assert.equal(pr.xp('smithing'), smithXp);
  assert.equal(pr.xp('fletching'), fletchXp + bowXp(g));
  assert.ok(bowXp(g) > 0);
});

test('the Fletching menu has a Bows tab built from every bow; the forge sends bows there', () => {
  const ui = readFileSync(new URL('../src/ui/fletching.js', import.meta.url), 'utf8');
  assert.match(ui, /\['arrows', 'Arrows'/);
  assert.match(ui, /\['bows', 'Bows'/);
  assert.match(ui, /GEAR\.filter\(\(g\) => isFletchedBow\(g\)/);
  assert.match(ui, /processOne: \(\) => pr\.craft\(g\.id\)/);
  const cat = readFileSync(new URL('../src/ui/catalog.js', import.meta.url), 'utf8');
  assert.match(cat, /Make at the Fletching menu/);
});

test('the flying arrow is one detailed mesh: shaft, broadhead, three vanes and a nock, pointing down +z', () => {
  const geo = arrowGeometry({ tip: 0xdfe6ee, fletch: 0xf2efe6 });
  const pos = geo.getAttribute('position');
  const col = geo.getAttribute('color');
  assert.equal(pos.count, col.count);
  assert.ok(pos.count > 600, `vertices: ${pos.count}`);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  assert.ok(bb.max.z > 0.5 && bb.min.z < -0.38, `${bb.min.z}..${bb.max.z}`);
  assert.ok(bb.max.z - bb.min.z < 1.1, 'about as long as before');
  // The tint reaches the head: a red-tipped arrow has red vertices, a plain one does not.
  const reds = (g) => { const c = g.getAttribute('color'); let n = 0; for (let i = 0; i < c.count; i++) if (c.getX(i) > 0.6 && c.getY(i) < 0.3) n++; return n; };
  assert.equal(reds(geo), 0);
  assert.ok(reds(arrowGeometry({ tip: 0xff2020, fletch: 0xf2efe6 })) > 20);
  const thick = arrowGeometry({ thick: 1.5 });
  thick.computeBoundingBox();
  assert.ok(thick.boundingBox.max.x > bb.max.x, 'skill arrows fly heavier');
});

test('an arrow noses along its flight: up when climbing, down when falling, and spins about its shaft', () => {
  const g = buildArrowMesh({});
  assert.equal(g.rotation.order, 'YXZ');
  aimArrow(g, 0, 5, 20, 0);
  assert.ok(g.rotation.x < 0, 'nose up while climbing');
  aimArrow(g, 0, -5, 20, 0.5);
  assert.ok(g.rotation.x > 0, 'nose down while falling');
  assert.ok(g.children[0].rotation.z > 0, 'turning');
  aimArrow(g, 20, 0, 0, 0);
  assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-6, 'follows a homing turn');
});
