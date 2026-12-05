// One clock for the whole of World 1: the hour of the day, the drift of the clouds and the comings and goings of
// the village folk are worked out from it, so every hunter standing in the same place sees the same sky and the
// same people in the same spots.
//
// The world server's own clock is the reference. It is sent in `welcome` and in every `pong` (server/world.js);
// this side keeps the difference to the browser's clock. Until the first one arrives the browser's clock stands in.

/** Real seconds per game hour: a whole day every twenty minutes, as the sky has always turned. */
export const HOUR_S = 50;
export const DAY_S = HOUR_S * 24;
/** The hour at the world clock's zero. */
const START_HOUR = 10.2;
/** Cloud drift wraps this often (real seconds), so the shader's numbers stay small enough to be exact. */
export const CLOUD_WRAP_S = 3600;

let offsetMs = 0;
let bestRtt = Infinity;
let synced = false;

/**
 * Take the world server's clock. `sentAt` is when the ping it answers was sent (this browser's clock); with it
 * the reply's travel time is halved out and the least-delayed reply wins.
 */
export function syncWorldClock(serverMs, sentAt = null, now = Date.now()) {
  const s = Number(serverMs);
  if (!Number.isFinite(s) || s <= 0) return false;
  const sent = Number(sentAt);
  const rtt = Number.isFinite(sent) && sent > 0 && sent <= now ? now - sent : null;
  if (rtt != null) {
    // A slow reply after a good one says less about the clock than the good one did.
    if (synced && rtt > bestRtt * 1.5 + 20) return false;
    bestRtt = Math.min(bestRtt, rtt);
    offsetMs = s + rtt / 2 - now;
  } else {
    offsetMs = s - now;
  }
  synced = true;
  return true;
}

export function worldClockSynced() {
  return synced;
}

/** Forget the world server's clock (tests, and a session that ends). */
export function resetWorldClock() {
  offsetMs = 0;
  bestRtt = Infinity;
  synced = false;
}

/** Milliseconds on the world clock. */
export function worldMs(now = Date.now()) {
  return now + offsetMs;
}

/** Seconds on the world clock. */
export function worldSeconds(now = Date.now()) {
  return worldMs(now) / 1000;
}

/** The hour of the day on World 1, 0..24. */
export function worldHour(ms = worldMs()) {
  const h = START_HOUR + ms / 1000 / HOUR_S;
  return ((h % 24) + 24) % 24;
}

/** The clouds' clock: world seconds, wrapped. */
export function cloudClock(ms = worldMs()) {
  const s = ms / 1000;
  return ((s % CLOUD_WRAP_S) + CLOUD_WRAP_S) % CLOUD_WRAP_S;
}

/** The clock the world's own moving parts run on (water, gate glows, the windmill): world seconds, wrapped. */
export const sceneClock = cloudClock;
