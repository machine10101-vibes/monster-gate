import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GREAT_BOSSES, GREAT_TYPES } from '../src/data/greatBosses.js';
import { GREAT_KITS } from '../src/data/greatKits.js';
import { screen } from './support/monsterScreen.js';

/**
 * What a hunter on World 1 sees of the twenty bosses' attacks: each lays its marks on the floor as it winds up, as many
 * as it has pieces, takes them away as it lands, and breaks the floor where it was marked.
 */
const DT = 1 / 30;
for (const type of GREAT_TYPES) {
  test(`${type}: every attack is marked on the floor before it lands, and seen as it does`, () => {
    const s = screen(type, 5);
    const { skills } = GREAT_BOSSES[type];
    const marks = [];
    s.game.fx.telegraph = (...a) => {
      const slot = { mesh: { position: { set() {} }, rotation: {}, material: { uniforms: { uCol: { value: { set() {} } } } } }, active: true, a };
      marks.push(slot);
      return slot;
    };
    s.game.fx.cancelTelegraph = (slot) => { if (slot) slot.active = false; };
    let T = 5000;
    const run = (secs) => { for (let t = 0; t < secs - 1e-6; t += DT) s.frame(T += DT, DT); };
    const trailed = [];
    const ribbons = () => s.log.filter(([what]) => what === 'ribbon').length;
    for (const [name, k] of Object.entries(skills)) {
      marks.length = 0;
      s.log.length = 0;
      s.tell(T, { state: `${name}wind` });
      run(k.wind * 0.6);
      const pieces = k.shape === 'rain' ? k.n : ['fan', 'cross'].includes(k.shape) ? GREAT_KITS[type].lines(name, 0).length : 1;
      assert.equal(marks.length, pieces, `${type}.${name}: a mark for each piece of it`);
      run(k.wind * 0.4);
      const before = ribbons();
      s.log.length = 0;
      s.tell(T, { state: name });
      run(DT);
      assert.ok(s.log.filter(([what]) => what !== 'ribbon').length > 4, `${type}.${name}: the floor shows it land`);
      run(k.strike);
      if (before + ribbons()) trailed.push(name);
      s.tell(T, { state: 'recover' });
      run(0.8);
      s.tell(T, { state: 'idle' });
      run(0.6);
    }
    // What it strikes with leaves its ribbon in the air: a blade, or the claws of those who have none.
    assert.ok(trailed.length >= 2, `${type}: only ${trailed.length} of its attacks leave a ribbon`);
  });
}

for (const type of ['courtthrall', 'gravehusk', 'silkling', 'hiveguard']) {
  test(`${type}: its blows leave a ribbon in the air`, () => {
    const s = screen(type, 5);
    let T = 5000;
    const run = (secs) => { for (let t = 0; t < secs - 1e-6; t += DT) s.frame(T += DT, DT); };
    s.tell(T, { state: 'windup' });
    run(0.6);
    s.tell(T, { state: 'attack' });
    run(0.3);
    assert.ok(s.log.some(([what]) => what === 'ribbon'), type);
  });
}
