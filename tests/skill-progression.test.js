import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SKILLS, TARGET_HOURS_99, audit, calibrate, targetCurve } from '../tools/progression-audit.mjs';
import { buryXp, paceScale, rollXp, runXp, staminaXp } from '../src/data/skillXp.js';

// Combat (attack, strength, defense) is paced by monster levels and kill times, not a resource table; it is
// reported by the audit but held to its own review.
const PACED = Object.keys(SKILLS).filter((id) => !['attack', 'strength', 'defense'].includes(id));
const res = audit();
const target = targetCurve();

test('every non-combat skill takes about the same time to reach 99', () => {
  for (const id of PACED) {
    const h = res[id][99];
    assert.ok(Math.abs(h - TARGET_HOURS_99) / TARGET_HOURS_99 < 0.1, `${id}: ${h.toFixed(0)} h to 99`);
  }
});

test('no skill is far ahead of or behind the target at any milestone', () => {
  for (const id of PACED) {
    for (const L of [30, 50, 70, 90]) {
      const ratio = res[id][L] / target[L];
      assert.ok(ratio > 0.4 && ratio < 1.6, `${id} reaches ${L} at ${res[id][L].toFixed(1)} h (target ${target[L].toFixed(1)} h)`);
    }
  }
});

test('each ten levels take longer than the ten before, in every skill', () => {
  for (const id of PACED) {
    let last = 0;
    for (let L = 20; L <= 90; L += 10) {
      const span = res[id][L] - res[id][L - 10];
      assert.ok(span > last, `${id}: levels ${L - 10}-${L} take ${span.toFixed(2)} h, not more than the ${last.toFixed(2)} h before`);
      last = span;
    }
  }
});

test('the resource tables are already on the calibrated pace', () => {
  for (const id of ['mining', 'woodcutting', 'fishing', 'cooking', 'firemaking', 'smithing', 'fletching']) {
    for (const [k, v] of Object.entries(calibrate(id))) {
      assert.ok(v.scale > 0.75 && v.scale < 1.33, `${id} ${k}: XP is ${v.scale.toFixed(2)}x off the pace; rerun tools/progression-audit.mjs --calibrate`);
    }
  }
});

test('agility, stamina and spirit awards grow with the skill level', () => {
  assert.equal(paceScale(1), 1);
  assert.ok(paceScale(99) > 25 && paceScale(99) < 35);
  assert.ok(rollXp(99).agility > rollXp(1).agility * 25);
  assert.ok(runXp(50) > runXp(1));
  assert.ok(staminaXp(22, 60) > staminaXp(22, 1));
  assert.equal(staminaXp(0, 50), 0);
  assert.ok(buryXp(99) > buryXp(1) * 25);
});
