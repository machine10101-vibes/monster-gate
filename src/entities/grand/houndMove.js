import { ease3 } from '../beastMove.js';
import { gallop, lay, mix, on, posesOf, sample, walk } from './fourLegs.js';

/**
 * How the Kennel Hound goes (src/entities/grand/houndForm.js): fourLegs.js's poses, laid by critter.js's clock. A hound
 * trots, and stretches into a gallop as it comes for somebody. `own`: { scale, stand, bite, pounce (rows of [seconds from the
 * blow, pose, ease] for a windup of 0.55), walk (its trot), run (its gallop), idle(T, t, g), extra(p, T, i, m) }
 */
const { max, min } = Math;
const TAU = Math.PI * 2;
const WROTE = 0.55;
const P = posesOf();
/** Its legs go, and it lies along the floor on its side. */
const DOWN = P({ y: -11.4, x: 0.02, nx: 0.5, ny: 0.2, hx: 0.1, jaw: 0.5, tx: 0.1, tc: -0.06, fl: { ...on(), on: 0, u: -0.7, l: 0.5, c: 0.4, p: 0.6 }, fr: { ...on(), on: 0, u: -0.2, l: 0.7, c: 0.5, p: 0.6 }, bl: { ...on(), on: 0, u: 0.5, l: 0.3, c: -0.2, p: 0.7 }, br: { ...on(), on: 0, u: 0.1, l: 0.6, c: -0.3, p: 0.7 } });
const BUCKLED = P({ y: -7, fwd: 1, x: 0.16, nx: 0.6, hx: 0.1, jaw: 0.7, tx: 0.3, fl: on(3, 0, 1.4), fr: on(1, 0, 1.4), bl: on(1, 0, 1.4), br: on(-1, 0, 1.4) });

export function houndBody(own) {
  const run = { half: 7.6, lift: 6, duty: 0.32, bound: 3, pitch: 0.16, ...own.run };
  function pose(p, i, m) {
    const { dt, t, gait: g, c, look } = i;
    const F = (m.four ||= { now: null, fast: 0 });
    let T;
    if (i.atk) T = sample(own[i.atk], own.stand, i.at, i.wind, WROTE);
    else {
      T = mix(own.stand, own.stand, 0);
      if (g > 0.01) {
        F.fast += ((m.state === 'chase' && g > 0.75 ? 1 : 0) - F.fast) * min(1, dt * 3);
        // How much floor goes by to a cycle of the gait's clock (critter.js).
        const ground = ((i.spd * TAU) / (0.6 + (2.4 * i.spd) / own.scale)) / own.scale / p.unit;
        walk(T, c, ground, g, own.walk);
        if (F.fast > 0.01) gallop(T, c / TAU, F.fast * g, run);
      } else F.fast = 0;
      T.y += Math.sin(t * 2.1) * 0.12 * (1 - g);
      T.ny += look * 0.4;
      T.hy += look * 0.4;
      own.idle?.(T, t, g);
    }
    F.now = F.now ? mix(F.now, T, min(1, dt * (i.atk ? 40 : 13))) : T;
    F.now.hx += (i.hk || 0) * 0.3;
    lay(p, F.now, { t: t * 1.6, sway: i.atk ? 0.4 : 1, level: [0.5, 0.4] });
    own.extra?.(p, F.now, i, m);
    return { rootY: F.now.up * p.unit, spin: F.now.spin };
  }
  /** `k` 0 to 1 over half a second: it buckles, and then it is down. */
  function fall(p, k, i, m) {
    const F = (m.four ||= { now: own.stand, fast: 0 });
    const from = (F.fell ||= F.now || own.stand);
    const T = k < 0.45 ? mix(from, BUCKLED, ease3(k / 0.45)) : mix(BUCKLED, DOWN, ease3((k - 0.45) / 0.55));
    lay(p, T, { t: 0, sway: 0 });
    own.extra?.(p, T, i, m);
    return { side: 1.35, y: max(0, k - 0.3) * 0.26 };
  }
  return { pose, fall };
}
