/**
 * The floor of an instance written down for World 1 (scripts/gen-den-floors.mjs -> server/den-floors.js), whose champions
 * have to find their way about in it. Squares of a metre; a square is open when a hunter has room to stand on it,
 * and can walk there from the gate.
 *
 *   x, z, w, d   the corner of the part that has any floor, and its size in squares
 *   open         how many squares are open
 *   rows         for each row: how many squares are closed, how many open, how many closed... base 36, by commas
 *   tall         the height of each open square, row by row, in tenths of a metre: the first, then how much each differs
 *                from the one before it, "n*k" for k in a row that differ by n
 */
/** As wide as a hunter is to the walls (src/entities/player.js), and where in a square they may be to have room there. */
const HUNTER = 0.35;
const SPOTS = [[0, 0], [-0.25, 0], [0.25, 0], [0, -0.25], [0, 0.25]];

export function sampleDenFloor(den, clear, gate) {
  let [x0, x1, z0, z1] = [Math.floor(gate.x), Math.floor(gate.x), Math.floor(gate.z), Math.floor(gate.z)];
  while (den.contains(x0 - 0.5, gate.z)) x0--;
  while (den.contains(x1 + 1.5, gate.z)) x1++;
  while (den.contains(gate.x, z0 - 0.5)) z0--;
  while (den.contains(gate.x, z1 + 1.5)) z1++;
  const w = x1 - x0 + 1;
  const d = z1 - z0 + 1;
  const height = new Float32Array(w * d);
  const free = new Uint8Array(w * d);
  for (let j = 0; j < d; j++) {
    for (let i = 0; i < w; i++) {
      const [x, z] = [x0 + i + 0.5, z0 + j + 0.5];
      if (!den.walkable(x, z) || !SPOTS.some(([sx, sz]) => clear(x + sx, z + sz, HUNTER))) continue;
      free[j * w + i] = 1;
      height[j * w + i] = den.heightAt(x, z);
    }
  }
  // From the gate, a step at a time: nothing that cannot be walked to, and no step a hunter could not take.
  let start = -1;
  let near = Infinity;
  for (let k = 0; k < free.length; k++) {
    const away = Math.hypot((k % w) + x0 + 0.5 - gate.x, ((k / w) | 0) + z0 + 0.5 - gate.z);
    if (free[k] && away < near) [near, start] = [away, k];
  }
  const seen = new Uint8Array(w * d);
  seen[start] = 1;
  for (const queue = [start]; queue.length;) {
    const k = queue.pop();
    const i = k % w;
    for (const [n, ok] of [[k - 1, i > 0], [k + 1, i < w - 1], [k - w, k >= w], [k + w, k < w * (d - 1)]]) {
      if (!ok || seen[n] || !free[n] || Math.abs(height[n] - height[k]) > 1.3) continue;
      seen[n] = 1;
      queue.push(n);
    }
  }
  const rows = [];
  const tall = [];
  let open = 0;
  let last = 0;
  for (let j = 0; j < d; j++) {
    const runs = [];
    let on = 0;
    let n = 0;
    for (let i = 0; i < w; i++) {
      const k = j * w + i;
      if (seen[k] !== on) { runs.push(n); on = seen[k]; n = 0; }
      n++;
      if (!seen[k]) continue;
      open++;
      const h = Math.round(height[k] * 10);
      const by = h - last;
      if (tall.length && tall.at(-1)[0] === by) tall.at(-1)[1]++;
      else tall.push([by, 1]);
      last = h;
    }
    if (on) runs.push(n);
    rows.push(runs.map((v) => v.toString(36)).join(','));
  }
  return { x: x0, z: z0, w, d, open, rows: rows.join(';'), tall: tall.map(([n, k]) => (k > 1 ? `${n}*${k}` : `${n}`)).join(' ') };
}
