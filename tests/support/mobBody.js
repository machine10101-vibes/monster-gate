import { strokeOf } from '../../src/entities/blow.js';
import { bossBody } from './bossBody.js';

const DT = 1 / 60;
/** A guard of a great hall as World 1 drives it: what bossBody gives, and `blow`, which is one of its plain blows (or shots) from its first moment to its last. */
export function mobBody(type, unit, kind) {
  const its = bossBody(type, {}, unit, kind);
  const names = kind.shots || kind.plain;
  const [wind, strike, rest] = kind.shots ? [0.8, 0.35, 0.9] : [0.55, 0.35, 0.55];
  /** `seen(m, s)`: s seconds from where it lands. */
  function blow(name, seen) {
    const m = its.boss('chase');
    its.run(m, 0.9);
    while (names[strokeOf({ ...m, blow: { n: m.stateN + 1 } }, names.length)] !== name) m.stateN++;
    let s = -wind;
    for (const [state, secs] of [['windup', wind], ['attack', strike], ['recover', rest], ['chase', 0.8]]) {
      m.stateN++;
      m.applyServerAnimState(state);
      its.run(m, secs, { seen: () => seen(m, (s += DT)) });
    }
    return m;
  }
  /** Everything it can be about but dying: `see(m, what)`. */
  function always(see) {
    for (const state of ['idle', 'chase']) for (const [speed, spin] of [[0, 0], [1.2, 0], [3.1, 0], [0, 2]]) its.run(its.boss(state), 2, { speed, spin, seen: (m) => see(m, `${state} at ${speed}, ${spin}`) });
    for (const name of names) blow(name, (m, s) => see(m, `${name} at ${s.toFixed(2)}`, name, s));
    for (let n = 0; n < kind.habits.length; n++) its.habit(its.boss('idle'), n, (m, u) => see(m, `habit ${n} at ${u.toFixed(2)}`, null, u, n));
  }
  return { ...its, blow, always };
}
