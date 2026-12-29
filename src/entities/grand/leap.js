import { GRAND_KITS_BY_DEN } from '../../data/grandBosses.js';
import { ramp } from '../beastMoves.js';

/**
 * A boss whose blow takes it to the other end of the hall. World 1 moves it only from the moment the blow lands (its `lunge`), and people see it get
 * there before that: so until then its body is carried on ahead of where World 1 has it, and as World 1 brings it after, it is given back.
 */
const { sin, cos, hypot, max } = Math;

/** How far it will have gone, in metres of the hall: where World 1 will let its lunge end, never out of its own ring. */
export function landsAt(m, { boss, kit, skill }) {
  const w = m.windAt || m;
  const home = m.home || w;
  const R = GRAND_KITS_BY_DEN[boss.den].inside(home.x, home.z) ? kit.ring : { x: home.x, z: home.z, r: 10 };
  for (let d = skill.lunge; d > 0; d -= 0.5) if (hypot(w.x + sin(w.yaw) * d - R.x, w.z + cos(w.yaw) * d - R.z) <= R.r - 2) return d;
  return 0;
}

/** How far ahead of where World 1 has it, it is when it has gone `part` of the way there, `s` seconds from the blow: in metres of the hall. */
export function carriedOn(m, leap, part, s) {
  const w = m.windAt || m;
  const left = max(0, landsAt(m, leap) - ((m.x - w.x) * sin(w.yaw) + (m.z - w.z) * cos(w.yaw)));
  return left * part * (1 - ramp(leap.skill.strike, leap.skill.strike + 0.3, s));
}
