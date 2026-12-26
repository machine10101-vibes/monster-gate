import { spring } from './beastMoves.js';
import { ownPhase } from './monsterDice.js';

/**
 * Loose cloth: strips hung round a thing in two or three lengths, each on a spring of its own, so they stream out behind
 * whatever wears them, swing on past when it stops, and are never still.
 */
const { sin, cos, max, min } = Math;

/** Hangs `list` = [{ on, at, turn (which way it faces round the body), long, wide }], each strip made of the carved `pieces`, `step` units long. */
export function hangRags(joint, list, pieces, step) {
  return list.map(({ on, at, turn = 0, long = 1, wide = 1 }, n) => {
    const ring = joint(on, at);
    ring.rotation.y = turn;
    let up = ring;
    const links = pieces.map((id, i) => {
      const g = joint(up, [0, i ? -step : 0, 0], id);
      if (!i) g.scale.set(wide, long, 1);
      up = g;
      return { g, x: { x: 0, v: 0 }, z: { x: 0, v: 0 } };
    });
    return { ring, links, turn, n };
  });
}

/**
 * Moves them: (x, z) is the way they are blown, in the space of what they hang on, `up` how far they are lifted all round,
 * `wild` how much they flutter, `limp` how nearly they just lie there. They are never blown in through the body.
 */
export function stirRags(rags, m, dt, { t, x = 0, z = 0, up = 0, wild = 1, limp = 0 }) {
  const ph = ownPhase(m) * 6.28;
  for (const { links, turn, n } of rags) {
    const [s, c] = [sin(turn), cos(turn)];
    const out = x * s + z * c;
    const across = x * c - z * s;
    links.forEach((L, i) => {
      const wave = (0.05 + 0.05 * i) * wild * (1 - limp);
      const w = sin(t * (2.6 + (n % 3) * 0.4) - i * 1.2 + n * 1.9 + ph);
      const lean = max(i ? -0.35 : -0.04, min(1.25, out * (0.8 + 0.4 * i) + up + 0.05)) + wave * w;
      L.g.rotation.set(-spring(L.x, lean * (1 - limp), 60 - i * 18, 7, dt), 0, spring(L.z, (across * 0.7 + wave * 0.8 * cos(t * 2.1 - i + n * 2.3 + ph)) * (1 - limp), 60 - i * 18, 7, dt));
    });
  }
}
