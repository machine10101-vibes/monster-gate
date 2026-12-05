// The dice of effect code written with a bare R(a, b) helper (skill effects, enchantment auras, gathering puffs).
// Such code never rolls a screen's own Math.random: whoever starts an effect hands it the dice every screen agrees on
// (sparkDice, actorDice, or one event of clockEvents/actorEvents from ./sparkDice.js) and the effect rolls those.
import { sparkDice } from './sparkDice.js';

/**
 * A box of dice for one module. `R(a, b)` and `roll()` read the dice handed in by `use(dice, fn)` while fn runs.
 * Outside any `use`, they read a fixed run named after the module, so a missed call still draws the same on every
 * screen that runs the same effects in the same order, never each screen's own chance.
 */
export function diceBox(name) {
  const loose = sparkDice(0, 0, `loose:${name}`);
  let dice = loose;
  const roll = () => dice();
  return {
    roll,
    R: (a = 0, b = 1) => a + dice() * (b - a),
    pick: (list) => list[(dice() * list.length) | 0],
    /** Run fn with these dice; the dice before come back afterwards (effects may nest). */
    use(next, fn) {
      const was = dice;
      dice = next || loose;
      try {
        return fn();
      } finally {
        dice = was;
      }
    },
    /** Each event of a steady emitter (clockEvents / actorEvents), run with that event's own dice. */
    each(events, fn) {
      for (const e of events) this.use(e.R, () => fn(e));
    },
  };
}
