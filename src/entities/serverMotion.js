/**
 * Smooth motion for World 1's monsters on a hunter's screen. The server moves them 15 times a second
 * (server/monsterMotion.js); drawing each one a little behind the newest word of it, on the straight line between the
 * two positions either side, gives an even speed between updates instead of a lurch at each one, so the legs keep a
 * steady stride. Every screen draws the same path the server walked, at the same delay.
 */

/** How far behind the newest word a monster is drawn (ms): about one and a half server ticks. */
export const INTERP_DELAY = 110;
/** The server's step (ms). */
export const SERVER_STEP = 1000 / 15;
const KEEP = 8;
const TAU = Math.PI * 2;

const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

/**
 * Note a position the server sent at `now` (ms). Word that it is still where it was only counts once a step has
 * passed (other news can repeat it at any moment); after a long stand still, the move is taken to have begun one
 * step before this word, not when it last moved.
 */
export function pushSample(buf, s, now) {
  const last = buf[buf.length - 1];
  if (last) {
    const same = Math.abs(last.x - s.x) < 1e-4 && Math.abs(last.z - s.z) < 1e-4 && Math.abs(angDiff(last.yaw, s.yaw)) < 1e-4;
    if (same) {
      if (now - last.t < SERVER_STEP * 1.5) return buf;
    } else if (now - last.t > SERVER_STEP * 2.5) {
      buf.push({ t: now - SERVER_STEP, x: last.x, z: last.z, yaw: last.yaw });
    }
    if (now <= last.t) now = last.t + 1;
  }
  buf.push({ t: now, x: s.x, z: s.z, yaw: s.yaw });
  while (buf.length > KEEP) buf.shift();
  return buf;
}

/** Where the monster is at time `t` (ms): between the two positions either side, or the last one if past it. */
export function sampleAt(buf, t) {
  if (!buf.length) return null;
  if (t <= buf[0].t) return { ...buf[0] };
  for (let i = buf.length - 1; i > 0; i--) {
    const a = buf[i - 1];
    const b = buf[i];
    if (t < a.t) continue;
    if (t >= b.t) return { ...b };
    const u = (t - a.t) / (b.t - a.t);
    return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: a.yaw + angDiff(a.yaw, b.yaw) * u, t };
  }
  return { ...buf[buf.length - 1] };
}
