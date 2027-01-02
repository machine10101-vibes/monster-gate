import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRAND_KITS } from '../src/data/grandBosses.js';
import { DONE, UNFINISHED_KIND as KIND } from '../src/entities/grand/unfinished.js';
import { AUTHOR_U as U, QUILL } from '../src/entities/grand/unfinishedForm.js';
import { MONSTER_BUILDERS } from '../src/entities/monsters.js';
import { bossBody, box, bright, meshes } from './support/bossBody.js';

/** The Unfinished Author's body (src/entities/grand/unfinishedForm.js) and how they go about it (src/entities/grand/unfinished.js). */
const { kit } = GRAND_KITS.unfinished;
const { boss, run, attack, habit, dies, at, low } = bossBody('unfinished', kit.skills, U, KIND);
const { abs, atan2, hypot, max, min } = Math;
const nib = (m) => at(m, m.model.parts.hand, 0, QUILL.point, 0);

test('one half of them is there and the other is only drawn, and the one comes no further than the other begins', () => {
  const { root, parts: p } = MONSTER_BUILDERS.unfinished();
  root.updateMatrixWorld(true);
  for (const o of meshes(root)) assert.ok(!o.geometry.attributes.position.array.some(Number.isNaN), 'whole');
  for (const o of [p.chestDrawn, p.headDrawn, p.skirtsDrawn]) assert.ok(box(o).max.x < 0.2, `drawn on the one side: ${box(o).max.x}`);
  const robe = p.skirts.children.find((o) => o.isMesh);
  assert.ok(box(robe).min.x > -0.2 && p.note && box(root).max.y > 1.9, `there on the other, with a note: ${box(robe).min.x}`);
});

test('the quill is in their hand through everything they do, and neither end of it is in the floor', () => {
  for (const k of Object.keys(kit.skills)) {
    let [off, under, above] = [0, 9, -9];
    attack(k, (m, s) => {
      const { hand, handR } = m.model.parts;
      off = max(off, at(m, hand).distanceTo(at(m, handR)));
      under = min(under, nib(m).y, at(m, hand, 0, QUILL.end, 0).y);
      if (s < 0) above = max(above, hand.position.y);
    });
    assert.ok(off < 0.12, `${k}: ${off} m from their hand`);
    assert.ok(under > -0.2, `${k}: ${under} m into the floor`);
  }
});

test('the point of it goes where each of them lands', () => {
  const sides = [];
  attack('underline', (m, s) => { if (s > -0.05 && s < 0.2) { const n = nib(m); sides.push(n.x); if (abs(s - 0.06) < 0.01) assert.ok(n.y < 1 && n.z > 2.6, `on the page before them: ${n.y}, ${n.z}`); } });
  assert.ok(max(...sides) - min(...sides) > 3, `and along it: ${max(...sides) - min(...sides)}`);
  attack('quillthrust', (m, s) => { if (abs(s + 0.2) < 0.01) assert.ok(nib(m).z < 2.5, 'drawn back'); if (abs(s - 0.1) < 0.01) assert.ok(nib(m).z > 5 && abs(nib(m).x) < 1.4, `straight out: ${nib(m).x}, ${nib(m).z}`); });
  const swept = [];
  attack('strikeout', (m, s) => { if (s > -0.14 && s < 0.14) swept.push(atan2(nib(m).x, nib(m).z)); });
  assert.ok(max(...swept) - min(...swept) > 1.8, `across the lot: ${max(...swept) - min(...swept)}`);
  attack('blankpage', (m, s) => { if (s > 0.1 && s < 0.6) { const e = at(m, m.model.parts.hand, 0, QUILL.end, 0); assert.ok(e.y < 1.6 && hypot(e.x, e.z) > 2.4, `the feather of it round the floor: ${e.y}, ${hypot(e.x, e.z)}`); } });
});

test('they write, go to the ink and have another try at the hand', () => {
  let [line, ink, hand] = [[], 9, 9];
  habit(boss('idle'), 0, (m, u) => { if (u > 0.2 && u < 0.5) line.push(nib(m).x); });
  habit(boss('idle'), 1, (m) => { ink = min(ink, nib(m).distanceTo(at(m, m.model.parts.well, 0, 8, 0))); });
  habit(boss('idle'), 2, (m, u) => { if (u > 0.3 && u < 0.6) hand = min(hand, nib(m).distanceTo(at(m, m.model.parts.note))); });
  assert.ok(max(...line) - min(...line) > 2 && ink < 0.7 && hand < 1.6, `${max(...line) - min(...line)} of a line; ${ink} from the ink; ${hand} from the hand`);
});

test('what was drawn is rubbed out, the candle is out, and the quill puts in the full stop by itself', () => {
  run(boss(), 0.2);
  let stood = 9;
  dies(boss(), DONE.gone - 0.1, (m, u) => {
    const { hand, skirtsDrawn, body, dot } = m.model.parts;
    assert.ok(low(m, body) > -0.25, `${low(m, body)} at ${u}`);
    if (u > DONE.stands && u < DONE.dots - 0.3) stood = min(stood, at(m, hand, 0, QUILL.end, 0).y);
    if (u > DONE.dots + 0.1) assert.ok(!skirtsDrawn.visible && dot.visible && bright(m.model.fire) < 0.1);
  });
  assert.ok(stood > 4, `on its point: ${stood}`);
});
