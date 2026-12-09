import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DEEPWELL_CENTER, DEEPWELL_ORE_BASE, DEEPWELL_SPOTS } from '../src/data/deepwellOres.js';
import { SAND_MINE } from '../src/world/desert.js';
import { createNodes } from '../server/content.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('Deepwell has three iron, three coal and three mithril seams, and two adamite', () => {
  const count = (t) => DEEPWELL_SPOTS.filter((s) => s.type === t).length;
  assert.deepEqual([count('iron'), count('coal'), count('mithril'), count('adamite')], [3, 3, 3, 2]);
  // The first eight keep their places, so the ids already in play on World 1 do not move.
  assert.deepEqual(DEEPWELL_SPOTS.slice(0, 8).map((s) => s.type), ['iron', 'iron', 'coal', 'coal', 'mithril', 'mithril', 'adamite', 'adamite']);
});

test('every seam is on the pit floor, off the ramp, with room to stand between rocks', () => {
  assert.deepEqual([DEEPWELL_CENTER.x, DEEPWELL_CENTER.z], [SAND_MINE.x, SAND_MINE.z]);
  for (const s of DEEPWELL_SPOTS) {
    assert.ok(Math.hypot(s.dx, s.dz) < SAND_MINE.pitR - 3, `${s.type} at ${s.dx},${s.dz} is on the floor`);
    assert.ok(!(Math.abs(s.dx) < SAND_MINE.rampHW && s.dz < -SAND_MINE.pitR + 2), 'clear of the ramp foot');
  }
  for (let i = 0; i < DEEPWELL_SPOTS.length; i++) for (let j = i + 1; j < DEEPWELL_SPOTS.length; j++) {
    const a = DEEPWELL_SPOTS[i], b = DEEPWELL_SPOTS[j];
    assert.ok(Math.hypot(a.dx - b.dx, a.dz - b.dz) >= 2.2, `${a.type} ${i} and ${b.type} ${j} are apart`);
  }
});

test('the World 1 server and the game share the same Deepwell rocks and ids', () => {
  const nodes = createNodes().filter((n) => n.kind === 'mine' && n.zone === 'Deepwell');
  assert.equal(nodes.length, DEEPWELL_SPOTS.length);
  DEEPWELL_SPOTS.forEach((s, i) => {
    const n = nodes.find((e) => e.id === `ore_${s.type}_${DEEPWELL_ORE_BASE + i}`);
    assert.ok(n, `server has ore_${s.type}_${DEEPWELL_ORE_BASE + i}`);
    assert.ok(Math.abs(n.x - (SAND_MINE.x + s.dx)) < 1e-9 && Math.abs(n.z - (SAND_MINE.z + s.dz)) < 1e-9);
  });
  assert.ok(DEEPWELL_ORE_BASE + DEEPWELL_SPOTS.length <= 80, 'below the zone mines’ ids');
  assert.match(src('../src/world/gatherSite.js'), /DEEPWELL_SPOTS\.forEach\(\(spot, i\) => \{\s*nodes\.push\(addRock\(world, spot\.type, cx \+ spot\.dx, cz \+ spot\.dz, DEEPWELL_ORE_BASE \+ i/);
});
