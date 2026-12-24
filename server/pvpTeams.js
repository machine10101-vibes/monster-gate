/**
 * Making even teams out of who has signed up. Hunters sign up alone or as a party, in groups that stay together;
 * a team is any set of whole groups that adds up to its size. Groups are served in the order they came.
 */

/** Every way to fill a team of `size` with group sizes: 2 → [[2], [1, 1]]. */
const FILLS = { 1: [[1]], 2: [[2], [1, 1]], 3: [[3], [2, 1], [1, 1, 1]] };

const countSizes = (list) => list.reduce((c, n) => { c[n] = (c[n] || 0) + 1; return c; }, {});

/** The earliest groups in `queue` ([{ ids }]) that can fill two teams of `size`, or null. */
function earliest(queue, size) {
  let best = null;
  for (const a of FILLS[size]) for (const b of FILLS[size]) {
    const need = countSizes([...a, ...b]);
    const picks = [];
    let ok = true;
    for (const [n, count] of Object.entries(need)) {
      const found = [];
      for (let i = 0; i < queue.length && found.length < count; i++) if (queue[i].ids.length === Number(n)) found.push(i);
      if (found.length < count) { ok = false; break; }
      picks.push(...found);
    }
    if (!ok) continue;
    picks.sort((x, y) => x - y);
    // Whoever waited longest goes first; then the match that keeps the fewest waiting behind it.
    if (!best || picks[0] < best[0] || (picks[0] === best[0] && picks.at(-1) < best.at(-1))) best = picks;
  }
  return best;
}

/**
 * The next match out of a queue: { teams: [[group, …], [group, …]], picks } with the groups' places in the queue, or
 * null when there are not enough hunters. `ratingOf(id)` splits the groups so the two teams are as even as they can be.
 */
export function nextMatch(queue, size, ratingOf = () => 1000) {
  const picks = earliest(queue, size);
  if (!picks) return null;
  const groups = picks.map((i) => queue[i]);
  const sum = groups.map((g) => g.ids.reduce((s, id) => s + ratingOf(id), 0));
  let best = null;
  // The first group is always on the first team: the other half of the splits are the same ones mirrored.
  for (let mask = 1; mask < 1 << groups.length; mask += 2) {
    let n = 0;
    let diff = 0;
    groups.forEach((g, i) => {
      const on = mask & (1 << i);
      if (on) n += g.ids.length;
      diff += on ? sum[i] : -sum[i];
    });
    if (n !== size) continue;
    if (!best || Math.abs(diff) < best.diff) best = { mask, diff: Math.abs(diff) };
  }
  if (!best) return null;
  return { picks, teams: [groups.filter((_, i) => best.mask & (1 << i)), groups.filter((_, i) => !(best.mask & (1 << i)))] };
}
