import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { CRANEWYRM_KIND as KIND, DONE } from '../src/entities/grand/cranewyrm.js';
import { CRANE, CRANE_U as U } from '../src/entities/grand/cranewyrmForm.js';
import { bossBody } from './support/bossBody.js';

/** Thousandfold's body (src/entities/grand/cranewyrmForm.js), and where its wings, its beak and its tail are when they land (src/entities/grand/cranewyrm.js). */
const { kit } = GRAND_KITS.cranewyrm;
const { boss, run, attack, habit, dies, at, low } = bossBody('cranewyrm', kit.skills, U, KIND);
const { abs, atan2, floor, hypot, max, min, PI } = Math;
const SIZE = 1.9;

test('it stands on two legs as a crane does, its neck up, its wings shut and nothing of it in the floor', () => {
  const m = boss();
  const p = m.model.parts;
  run(m, 3, { seen: (_, t) => { if (t > 0.5) for (const f of p.feet) assert.ok(abs(at(m, f, 0, -CRANE.sole, 0).y) < 0.1, `a foot at ${at(m, f, 0, -CRANE.sole, 0).y}`); } });
  assert.ok(p.feet.length === 2 && at(m, p.head).y > 4.5, 'its head over anyone');
  for (const f of p.fans) assert.ok(abs(at(m, f, 0, CRANE.long, 0).x) < 2.4, 'its wings along its sides');
  assert.ok(low(m, m.model.root) > -0.06, `${low(m, m.model.root)}`);
});

test('its wings are open and then shut before it; it breathes from a neck that is out; and there is room under its tail', () => {
  let wide = 0;
  attack('wingfold', (m, s) => {
    const [l, r] = m.model.parts.fans.map((f) => at(m, f, 0, CRANE.long * 0.7, 0));
    if (s < 0) wide = max(wide, hypot(l.x - r.x, l.z - r.z));
    if (abs(s - 0.1) < 0.01) assert.ok(wide > 5 && min(l.z, r.z) > 1, `${wide} wide, and then ${min(l.z, r.z)} before it`);
  });
  attack('whitebreath', (m, s) => { if (abs(s - 0.14) < 0.01) assert.ok(at(m, m.model.parts.tip).z > 3.4 && m.model.parts.jaw.rotation.x > 0.35, 'out, and open'); });
  const round = new Set();
  attack('tailcrease', (m, s) => {
    if (s < 0.05 || s > 0.48) return;
    const e = at(m, m.model.parts.tuft);
    round.add(floor(((atan2(e.x, e.z) + PI) / (2 * PI)) * 5.99));
    assert.ok(hypot(e.x, e.z) > kit.skills.tailcrease.r0 && at(m, m.model.parts.tail[1]).y > 1.9, `${hypot(e.x, e.z)} out, and ${at(m, m.model.parts.tail[1]).y} up`);
  });
  assert.ok(round.size >= 5, `all the way round: ${round.size}`);
});

test('it is a dart down the lane, flat, and over the floor', () => {
  attack('papercrash', (m, s) => {
    if (s < 0.06 || s > 0.4) return;
    const { head, tail } = m.model.parts;
    assert.ok(abs(at(m, head).y - at(m, tail[3]).y) < 1.6, `flat: ${at(m, head).y}, ${at(m, tail[3]).y}`);
    assert.ok(low(m, m.model.root) > -0.05, `${low(m, m.model.root)}`);
  }, { lunge: 12 });
});

test('it dances, preens, sleeps on one leg and folds another; and there is one left of it at the end', () => {
  const does = [(p, y) => min(...y), (p) => p.neck[0].rotation.y, (p, y) => abs(y[0] - y[1]), (p) => (p.small.visible ? p.small.position.y : 0)];
  does.forEach((f, i) => {
    let most = 0;
    habit(boss('idle'), i, (m) => { const p = m.model.parts; most = max(most, f(p, p.feet.map((o) => at(m, o).y))); assert.ok(low(m, m.model.root) > -0.1, `${KIND.habits[i][0]}: ${low(m, m.model.root)}`); });
    assert.ok(most > [0.5, 1.6, 0.5, 2][i], `${KIND.habits[i][0]}: ${most}`);
  });
  dies(boss(), DONE.gone - 0.1, (m, u) => {
    const { body, small } = m.model.parts;
    assert.ok(low(m, body) > -0.12 || !body.visible, `${low(m, body)} at ${u}`);
    if (u > DONE.up + 0.4) assert.ok(!body.visible && small.visible && small.position.y * SIZE > 0.5, 'one, and it goes');
  });
});
