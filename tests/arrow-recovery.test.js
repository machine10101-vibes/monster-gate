import test from 'node:test';
import assert from 'node:assert/strict';
import { ARROW_RECOVERY_CHANCE, arrowMark, recoverArrows, tallyArrow } from '../src/data/arrowRecovery.js';
import { Progress } from '../src/systems/progress.js';
import { squareBagWithRecord } from '../src/systems/rewardSync.js';

test('each arrow has its own 50% chance to come back', () => {
  assert.equal(ARROW_RECOVERY_CHANCE, 0.5);
  let tally = null;
  for (let i = 0; i < 4; i++) tally = tallyArrow(tally, 'iron_arrow');
  tally = tallyArrow(tally, 'steel_arrow');
  tally = tallyArrow(tally, 'gold');
  assert.deepEqual(tally, { iron_arrow: 4, steel_arrow: 1 }, 'only arrows are counted, each metal apart');
  const rolls = { iron: [0.1, 0.5, 0.49, 0.9], steel: [0.2] };
  const seq = [...rolls.iron, ...rolls.steel];
  const ordered = recoverArrows({ iron_arrow: 4 }, () => seq.shift());
  assert.deepEqual(ordered, [{ kind: 'good', id: 'iron_arrow', amount: 2 }]);
  assert.deepEqual(recoverArrows(tally, () => 0.99), []);
  assert.deepEqual(recoverArrows(null), []);
  const many = recoverArrows({ iron_arrow: 20000 })[0].amount;
  assert.ok(many > 9500 && many < 10500, `about half come back (${many})`);
});

test('an arrow is counted for the monster it is shot at', () => {
  const shot = { x: 0, y: 1, z: 0, vx: 0, vz: 20, life: 1.3, r: 0.35 };
  const near = { x: 0.2, y: 0, z: 6, radius: 0.6 };
  const far = { x: 0, y: 0, z: 12, radius: 0.6 };
  const behind = { x: 0, y: 0, z: -4, radius: 0.6 };
  const wide = { x: 3, y: 0, z: 5, radius: 0.6 };
  assert.equal(arrowMark([far, near, behind], shot), near);
  assert.equal(arrowMark([behind], shot), null);
  assert.equal(arrowMark([wide], shot), null);
  assert.equal(arrowMark([wide], shot, wide), wide, 'a narrow miss at the target still counts for it');
  assert.equal(arrowMark([{ ...near, dead: true }, far], shot), far);
  assert.equal(arrowMark([{ x: 0, y: 0, z: 60, radius: 0.6 }], shot), null, 'out of range');
});

test('a full bag still takes arrows its quiver has room for', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: { iron_bar: 20 * 40 }, materials: {}, crafted: {} });
  p.data.armor = { ...p.data.armor, quiver: 'quiver' };
  p.data.ammo = 'iron_arrow';
  p.data.quiverLoad = { id: 'iron_arrow', n: 90 };
  assert.deepEqual(p.roomForBody([{ i: 0, kind: 'good', id: 'iron_arrow', amount: 12 }, { i: 1, kind: 'good', id: 'steel_arrow', amount: 3 }]), { 0: 9, 1: 0 });
  assert.equal(p.addGood('iron_arrow', 9), 9);
  assert.equal(p.data.quiverLoad.n, 99);
  assert.equal(p.addGood('iron_arrow', 1), 0);
});

test('loading the quiver is told to World 1, so a sign-in cannot hand the same arrows out twice', () => {
  const p = new Progress();
  p.sessionOnly = true;
  p.loadRaw({ goods: {}, materials: {}, crafted: {} });
  p.data.armor = { ...p.data.armor, quiver: 'quiver' };
  p.data.ammo = 'iron_arrow';
  const record = { iron_arrow: 0 };
  p.onSpend = (kind, id, n) => { record[id] = Math.max(0, record[id] - n); };
  record.iron_arrow += 5; // World 1 pays five recovered arrows
  assert.equal(p.addGood('iron_arrow', 5), 5);
  assert.equal(p.data.quiverLoad.n, 5);
  assert.equal(record.iron_arrow, 0);
  squareBagWithRecord(p, { join: true, goods: record, materials: {} }, () => {});
  assert.equal(p.data.quiverLoad.n + p.good('iron_arrow'), 5);
  assert.equal(p.drawArrow(), 'iron_arrow', 'the shot knows which arrow it spent');
});
