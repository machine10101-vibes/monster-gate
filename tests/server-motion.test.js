import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { INTERP_DELAY, SERVER_STEP, pushSample, sampleAt } from '../src/entities/serverMotion.js';
import { sampleRoamSpots, roamSpotsFor } from '../src/world/roamSpots.js';

test('a World 1 monster is drawn at an even pace between server updates', () => {
  const buf = [];
  // The server moves it 0.3 a tick along x.
  for (let i = 0; i <= 10; i++) pushSample(buf, { x: i * 0.3, z: 0, yaw: 0 }, 1000 + i * SERVER_STEP);
  const xs = [];
  for (let t = 1400; t < 1700; t += 16) xs.push(sampleAt(buf, t - INTERP_DELAY).x);
  const steps = xs.slice(1).map((x, i) => x - xs[i]);
  const avg = steps.reduce((a, b) => a + b, 0) / steps.length;
  for (const s of steps) assert.ok(Math.abs(s - avg) < avg * 0.05, `even steps (${s.toFixed(4)} vs ${avg.toFixed(4)})`);
});

test('word that it stands still does not squeeze a move, and a long stand still does not stretch one', () => {
  const buf = [];
  pushSample(buf, { x: 0, z: 0, yaw: 0 }, 0);
  // Other news repeats where it is half a step later: not a new point on its path.
  pushSample(buf, { x: 0, z: 0, yaw: 0 }, SERVER_STEP / 2);
  assert.equal(buf.length, 1);
  // It stood for 5 s, then moved: the move takes one step, not 5 s.
  pushSample(buf, { x: 0.3, z: 0, yaw: 0 }, 5000);
  const mid = sampleAt(buf, 5000 - SERVER_STEP / 2);
  assert.ok(Math.abs(mid.x - 0.15) < 1e-6, `half way through the step (${mid.x})`);
  // Turning: the short way round.
  const turn = [];
  pushSample(turn, { x: 0, z: 0, yaw: 3.0 }, 0);
  pushSample(turn, { x: 0, z: 0, yaw: -3.0 }, SERVER_STEP);
  const y = sampleAt(turn, SERVER_STEP / 2).yaw;
  assert.ok(Math.abs(Math.cos(y) + 1) < 0.01, `through PI, not through 0 (${y})`);
});

test('roam spots are kept only where the whole path from the post is clear, dry and level', () => {
  // Flat ground at 3, a pond to the east (x > 2.5), a wall to the north (z > 3), a step up to the south (z < -3).
  const ground = {
    at: (x, z) => (x > 2.5 ? { ok: false } : { ok: true, y: z < -3 ? 4.5 : 3 }),
    clear: (x, z) => z <= 3,
  };
  const spots = sampleRoamSpots({ x: 0, z: 0, y: 3 }, ground, { max: 8 });
  assert.ok(spots.length >= 3);
  for (const [x, z] of spots) {
    assert.ok(x <= 2.5, `no spot in the pond (${x}, ${z})`);
    assert.ok(z <= 3, 'none through the wall');
    assert.ok(z >= -3, 'none up the step');
    assert.ok(Math.hypot(x, z) >= 1.5, 'none on top of the post');
  }
  assert.deepEqual(roamSpotsFor({ a: [10, 10, [[11, 10]]] }, 'a', 10, 10), [[11, 10]]);
  assert.equal(roamSpotsFor({ a: [10, 10, [[11, 10]]] }, 'a', 14, 10), null, 'a moved post keeps none');
});

test('monsters step their feet round when they turn on the spot, and are drawn from the interpolated path', async () => {
  const { turnStepSpeed } = await import('../src/entities/monsters.js');
  assert.ok(turnStepSpeed(1.5, 0.8, 'idle') > 0.5);
  assert.equal(turnStepSpeed(1.5, 0.8, 'windup'), 0);
  assert.equal(turnStepSpeed(0.05, 0.8, 'idle'), 0);
  const src = readFileSync(new URL('../src/entities/monsters.js', import.meta.url), 'utf8');
  assert.match(src, /sampleAt\(this\.motionBuf, motionClock\(\) - INTERP_DELAY\)/);
  assert.match(src, /pushSample\(this\.motionBuf \|\|= \[\], target, motionClock\(\)\)/);
});
