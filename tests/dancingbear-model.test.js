import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEAR_U as U, HEAD, PAW } from '../src/entities/grand/bearForm.js';
import { DANCINGBEAR_KIND, turned } from '../src/entities/grand/mobs/dancingbear.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { strokesOf } from '../src/entities/serverAnim.js';
import { box, meshes, way } from './support/bossBody.js';
import { mobBody } from './support/mobBody.js';

/** The Dancing Bear's body (src/entities/grand/bearForm.js) and how he goes about it (src/entities/grand/mobs/dancingbear.js). */
const TYPE = 'dancingbear';
const { boss, blow, always, habit, dies, at, low } = mobBody(TYPE, U, DANCINGBEAR_KIND);
const claws = (m, k) => at(m, m.model.parts[`hand${k}`], 0, PAW.claw, 0);

test('he is a bear: short legs, a long back, a muzzle well before him, and a chain from the ring in it that is fixed to nothing', () => {
  const { root, parts: p } = MONSTER_BUILDERS[TYPE]();
  root.updateMatrixWorld(true);
  for (const k of ['fez', 'tassel', 'ring', 'jaw']) assert.ok(p[k], k);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  const all = box(root);
  assert.ok(p.hip.position.y < all.max.y * 0.36, 'on short legs');
  assert.ok(HEAD.ring[2] * U > 0.38, 'a muzzle');
  assert.equal(p.links.length, 4);
  assert.equal(p.links[3].children.filter((o) => !o.isMesh).length, 0);
});

test('whatever he does his feet are on the floor, his paws are not in it, and the fez is on his head', () => {
  const worst = { feet: [9], paws: [9], fez: [9], chain: [9] };
  const least = (k, v, what) => { if (v < worst[k][0]) worst[k] = [v, what]; };
  always((m, what) => {
    const p = m.model.parts;
    least('feet', Math.min(low(m, p.footL), low(m, p.footR)), what);
    least('paws', Math.min(claws(m, 'L').y, claws(m, 'R').y), what);
    least('fez', 0.03 - at(m, p.fez).distanceTo(at(m, p.head, ...HEAD.fez)), what);
    least('chain', box(p.links[3]).min.y - m.obj.position.y, what);
  });
  assert.ok(worst.feet[0] > -0.16, `his feet: ${worst.feet}`);
  assert.ok(worst.paws[0] > -0.08, `his paws: ${worst.paws}`);
  assert.ok(worst.fez[0] > 0, `the fez: ${worst.fez}`);
  assert.ok(worst.chain[0] > -0.1, `the chain: ${worst.chain}`);
});

test('three blows: both paws up and down, the one across, and as wide as he goes and shut', () => {
  assert.equal(strokesOf(TYPE), 3);
  const saw = {};
  for (const name of DANCINGBEAR_KIND.plain) blow(name, (m, s) => {
    const o = (saw[name] ||= { high: 0, wide: 0, ahead: 0, low: 9, x: [], gap: 9 });
    const [l, r] = [claws(m, 'L'), claws(m, 'R')];
    if (s < -0.1) { o.high = Math.max(o.high, Math.min(l.y, r.y)); o.wide = Math.max(o.wide, l.distanceTo(r)); }
    if (s > -0.06 && s < 0.14) { o.ahead = Math.max(o.ahead, r.z); o.low = Math.min(o.low, r.y); o.x.push(r.x); o.gap = Math.min(o.gap, Math.abs(l.x - r.x)); }
  });
  const { overhead: o, side: a, lunge: h } = saw;
  assert.ok(o.high > 3.6 && o.low < 0.7 && o.ahead > 1.7, `down from ${o.high.toFixed(2)} to ${o.low.toFixed(2)}, ${o.ahead.toFixed(2)} out`);
  assert.ok(a.ahead > 1.7 && Math.max(...a.x) - Math.min(...a.x) > 0.8, `across, ${a.ahead.toFixed(2)} out`);
  assert.ok(h.wide > 2.8 && h.gap < 1.1 && h.ahead > 1.8, `from ${h.wide.toFixed(2)} to ${h.gap.toFixed(2)} apart, ${h.ahead.toFixed(2)} out`);
});

test('left alone he goes twice round to music that only he hears, and both his feet go with him', () => {
  let [round, was, off] = [0, null, 9];
  assert.ok(Math.abs(turned(1) - 4 * Math.PI) < 1e-9);
  habit(boss('idle'), 0, (m) => {
    const f = way(m.model.parts.hip, 0, 0, 1);
    const a = Math.atan2(f.x, f.z);
    if (was !== null) round += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    off = Math.min(off, way(m.model.parts.footL, 0, 0, 1).dot(f));
  });
  assert.ok(Math.abs(round) > 11.5, `${round.toFixed(1)} radians`);
  assert.ok(off > 0.75, `his foot is with his hips: ${off.toFixed(2)}`);
});

test('struck down he lies on his front, and the fez rolls off and lies there', () => {
  const m = boss('chase');
  dies(m, 3, () => {});
  const p = m.model.parts;
  assert.ok(box(p.body).max.y < 1.9 && low(m, p.body) > -0.35, `${box(p.body).max.y}, ${low(m, p.body)}`);
  assert.ok(box(p.fez).max.y < 0.6 && low(m, p.fez) > -0.12, `${low(m, p.fez)}`);
  assert.ok(at(m, p.fez).distanceTo(at(m, p.head, ...HEAD.fez)) > 0.8);
});
