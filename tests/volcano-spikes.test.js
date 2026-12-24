import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { CEILING_SPIKES, spikeTargets } from '../src/world/volcanoSpikes.js';
import { ceilingEnraged, underSpike } from '../src/data/ceilingSpikes.js';
import { planVolcanoDen } from '../src/world/volcanoDen.js';
import { VOLCANO_DEN as V } from '../src/data/volcanoDen.js';

const src = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const plan = planVolcanoDen();
const den = {
  walkable(x, z) {
    const i = Math.floor(z - V.oz) * V.w + Math.floor(x - V.ox);
    return x >= V.ox && z >= V.oz && x < V.ox + V.w && z < V.oz + V.d && plan.open[i] === 1 && plan.lava[i] === 0;
  },
};

test('a volley falls ahead of the hunter and around them, on open ground, never on Volcanum', () => {
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const P = { x: 1026, z: 838 };
  const volcanum = { x: V.nest.x, z: V.nest.z };
  const lead = { x: 1.5, z: 0 };
  const t = spikeTargets(den, P, lead, volcanum, 6, rng);
  assert.ok(t.length >= 4, `${t.length} spikes`);
  assert.deepEqual(t[0], { x: P.x + lead.x, z: P.z + lead.z }, 'the first falls where the hunter is heading');
  for (const q of t) {
    assert.ok(den.walkable(q.x, q.z), 'never into the lava or a wall');
    assert.ok(Math.hypot(q.x - volcanum.x, q.z - volcanum.z) > 4);
    assert.ok(Math.hypot(q.x - P.x, q.z - P.z) < 9, 'all near the hunter');
  }
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) assert.ok(Math.hypot(t[i].x - t[j].x, t[i].z - t[j].z) > 2.6, 'spaced so there is room to dodge');
});

test('spikes are telegraphed, hurt only inside their circle, and come faster when Volcanum is hurt', () => {
  const C = CEILING_SPIKES;
  assert.ok(C.warn >= 1.2, 'time to see the circle and move');
  assert.ok(C.fall < C.warn);
  assert.ok(C.dmg > 0 && C.dmg < 12, 'a little less than his bite');
  assert.ok(C.enragedCooldown[1] <= C.cooldown[0], 'below half health he calls them more often');
  assert.ok(C.enragedCount[0] > C.count[1] - 1, 'and more at once');
  const spike = { x: 10, z: 10 };
  assert.equal(underSpike(spike, 11, 2, 10, 2), true, 'inside the circle, on the floor');
  assert.equal(underSpike(spike, 10 + C.radius + 0.01, 2, 10, 2), false, 'just outside it');
  assert.equal(underSpike(spike, 10, 2 + C.headroom + 0.1, 10, 2), false, 'mid-leap over it');
  assert.equal(ceilingEnraged({ hp: 49, maxHp: 100 }), true);
  assert.equal(ceilingEnraged({ hp: 50, maxHp: 100 }), false);
  const s = src('../src/world/volcanoSpikes.js');
  assert.match(s, /fx\?\.telegraph\?\.\(sp\.x, sp\.ground \+ 0\.05, sp\.z, 0, 'circle', C\.radius/);
  assert.match(src('../src/main.js'), /updateCeilingSpikes\(this, dt\);/);
  // Online only: the browser neither rolls a volley nor judges a hit. World 1 does both.
  assert.doesNotMatch(s, /\.hurt\(/, 'no local damage');
  assert.doesNotMatch(s, /spikeTargets\(|callDown|S\.cool/, 'no local volley');
  assert.match(src('../server/world.js'), /this\.tickCeilingSpikes\(t\);/);
});

test('the den has lavafalls, fissures, smoke, embers, heat haze and a dressed nest', () => {
  const d = src('../src/world/volcanoDen.js');
  assert.equal(V.falls.length, 3);
  for (const [fx, fz] of V.falls) assert.equal(plan.lava[Math.floor(fz) * V.w + Math.floor(fx)], 1, 'each fall lands in a pool');
  for (const marker of ['volcano-lavafalls', 'Glowing fissures', 'heat haze', 'volcano-smoke', "Volcanum's nest", 'volcano-embers']) assert.ok(d.includes(marker), marker);
  assert.match(d, /let h = beyond < 2 \? 7\.2/, 'the crater wall behind Volcanum climbs in terraces');
});
