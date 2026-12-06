import assert from 'node:assert/strict';
import test from 'node:test';
import { IdleLife } from '../src/entities/hunterIdle.js';

test('a hunter at rest breathes, shifts weight, keeps soft joints and looks around', () => {
  const life = new IdleLife(0.42);
  const seen = { yaw: [], legs: [], looks: new Set() };
  for (let f = 0; f < 60 * 40; f++) {
    const t = f / 60;
    const p = life.update(1 / 60, t, f > 60 * 20, 0.1, 0.05);
    for (const v of Object.values(p)) assert.ok(Number.isFinite(v));
    // Never locked straight: knees and elbows always keep a bend.
    assert.ok(p.kneeL >= 0.09 && p.kneeR >= 0.09);
    assert.ok(p.elbowL > 0.2 && p.elbowR > 0.2);
    // The head stays within a natural range.
    assert.ok(Math.abs(p.headYaw) < 0.8 && Math.abs(p.headPitch) < 0.5);
    seen.yaw.push(p.headYaw);
    seen.legs.push(p.kneeL - p.kneeR);
    seen.looks.add(life.look);
  }
  const spread = (a) => Math.max(...a) - Math.min(...a);
  assert.ok(spread(seen.yaw) > 0.5, 'the head turns to look around');
  assert.ok(Math.max(...seen.legs) > 0.15 && Math.min(...seen.legs) < -0.15, 'weight moves from one leg to the other');
  assert.ok(seen.looks.has('camera') && seen.looks.size >= 3, [...seen.looks].join());
});
