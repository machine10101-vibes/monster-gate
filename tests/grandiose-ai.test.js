import test from 'node:test';
import assert from 'node:assert/strict';
import { think, DEFS, SCALE, ringPoint } from '../src/entities/grandioseAI.js';
import { TIDE_DEN, inGrandiosePool } from '../src/data/tideDen.js';
import { STATS } from '../server/content.js';

/** Runs his brain against a stand-in game: a hunter on the platform who wanders, and counts every attack he starts. */
function simulate(seconds, hpFrac = 1) {
  const PF = TIDE_DEN.platform;
  const hits = [];
  const g = {
    fx: { burst() {}, ring() {}, telegraph() { return { active: true }; } },
    audio: { tone() {} },
    shake() {},
    spawnProjectile(p) { hits.push(['bolt', p.dmg]); },
  };
  const P = { pos: { x: PF.x, y: TIDE_DEN.floor, z: PF.z - 4 }, hurt(d) { hits.push(['hurt', d]); return true; } };
  const m = {
    x: TIDE_DEN.lair.x, z: TIDE_DEN.lair.z, y: TIDE_DEN.water, yaw: 0, baseScale: SCALE, def: DEFS.grandiose,
    maxHp: DEFS.grandiose.hp, hp: DEFS.grandiose.hp * hpFrac, state: 'swim', warn() {}, clearWarn() {},
  };
  const states = new Set();
  let escapes = 0;
  const dt = 1 / 30;
  for (let i = 0; i < seconds / dt; i++) {
    const a = i * dt * 0.4;
    P.pos.x = PF.x + Math.sin(a) * 5;
    P.pos.z = PF.z + Math.cos(a) * 5;
    const dist = Math.hypot(P.pos.x - m.x, P.pos.z - m.z);
    const [vx, vz] = think(m, dt, { g, P, dist, sees: true });
    assert.ok(Number.isFinite(vx) && Number.isFinite(vz), `finite move in ${m.state}`);
    // His brain always leaves him in the water (it puts him back if a step carried him out).
    assert.ok(inGrandiosePool(m.x, m.z), `out of the pool in ${m.state} at ${m.x.toFixed(1)},${m.z.toFixed(1)}`);
    m.x += vx * dt;
    m.z += vz * dt;
    states.add(m.state);
    if (!inGrandiosePool(m.x, m.z)) escapes++;
  }
  return { states, hits, m, escapes };
}

test('Grandiose is drawn huge and his client and server stats agree', () => {
  assert.ok(SCALE >= 2.2, 'much larger than his model');
  assert.equal(TIDE_DEN.scale, SCALE);
  const d = DEFS.grandiose;
  const s = STATS.grandiose;
  assert.equal(d.hp, s.hp);
  assert.equal(d.dmg, s.dmg);
  assert.equal(d.speed, s.speed);
  assert.ok(d.radius >= 5, 'hit radius grows with him');
});

test('his swim ring stays in the pool on every side he can reach', () => {
  for (let a = 0; a < Math.PI * 2; a += 0.2) {
    const p = ringPoint(a, 7);
    assert.ok(inGrandiosePool(p.x, p.z), `ring point at ${a.toFixed(1)}`);
  }
});

test('he uses his whole arsenal, stays in the water and hurts the hunter', () => {
  // His picks are random. One 120s fight can miss a close attack; three fights still have to show the arsenal.
  const moves = ['surge', 'jetwind', 'geowind', 'wavewind', 'breathwind', 'breath', 'dive', 'under', 'breach', 'spoutwind'];
  let states;
  let hits;
  let escapes;
  for (let n = 0; n < 3; n++) {
    ({ states, hits, escapes } = simulate(120));
    const close = states.has('bitewind') || states.has('slamwind');
    const arsenal = moves.every((s) => states.has(s));
    const hurt = hits.some((h) => h[0] === 'hurt');
    if (close && arsenal && hurt && escapes < 20) break;
  }
  assert.ok(escapes < 20, `rarely steps out of the water (${escapes})`);
  for (const s of moves) assert.ok(states.has(s), `used ${s}`);
  assert.ok(states.has('bitewind') || states.has('slamwind'), 'close attacks');
  assert.ok(hits.some((h) => h[0] === 'hurt'), 'landed hits');
});

test('below half health he roars and stays enraged', () => {
  const { states, m } = simulate(90, 0.4);
  assert.ok(m.raged);
  assert.ok(states.has('roar'));
});
