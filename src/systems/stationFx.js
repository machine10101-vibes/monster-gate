/**
 * Working at a station, as it looks: at the anvil the hunter swings a smith's hammer down on the work (sparks and a
 * ring of metal on each strike); at the forge they work the bellows and the fire flares. Drawn from the hunter's
 * gather animation ('smith' or 'smelt'), which World 1 passes on like any other stroke (src/net/hunterAct.js), and run
 * from Player.presentBody, so every screen draws the same work for every hunter. Looks only: the bars and gear are
 * made in src/main.js (runStationJob).
 */

/** Seconds for one hammer stroke at the anvil, and for one push of the bellows at the forge. */
export const STRIKE_SECONDS = 0.66;
export const BELLOWS_SECONDS = 1.3;
/** Where in a stroke the hammer meets the anvil, and where the bellows blow. */
export const STRIKE_AT = 0.56;
export const BLOW_AT = 0.5;

export const STATION_ANIMS = new Set(['smith', 'smelt']);
const SPARK = [0xffd27a, 0xff8a1e, 0xfff4c0, 0xffffff];
const FLAME = [0xff8a1e, 0xffd27a, 0xff5a1a];

const crossed = (a, b, at) => (a <= b ? a < at && b >= at : a < at || b >= at);

/** The stroke the hunter is in (0..1) after `t` seconds of work. */
export function stationPhase(name, t) {
  const len = name === 'smelt' ? BELLOWS_SECONDS : STRIKE_SECONDS;
  return ((t % len) + len) % len / len;
}

/**
 * One frame of a hunter's work at a station (their own or another's): keeps the stroke turning, and plays the sparks,
 * flare and sound as the hammer lands or the bellows blow. `actor.stationPhase` is what the pose reads.
 */
export function tickStation(actor, dt) {
  const a = actor.state === 'gather' && actor.gatherReady && STATION_ANIMS.has(actor.gAnim?.name) ? actor.gAnim : null;
  if (!a) {
    actor.stationPhase = null;
    actor.stationT = 0;
    return;
  }
  const prev = actor.stationPhase ?? 0;
  actor.stationT = (actor.stationT || 0) + dt;
  const u = stationPhase(a.name, actor.stationT);
  actor.stationPhase = u;
  const fx = actor.game?.fx;
  const audio = actor.game?.audio;
  const f = actor.facing;
  const P = actor.pos;
  if (!fx || !f || !P) return;
  if (a.name === 'smith' && crossed(prev, u, STRIKE_AT)) {
    // The face of the anvil, a long arm's reach in front of the hunter.
    const x = P.x + f.x * 0.95 - f.z * 0.12;
    const z = P.z + f.z * 0.95 + f.x * 0.12;
    const y = P.y + 0.92;
    fx.burst(x, y, z, SPARK, 9, 3.4, 0.05, 0.42, 9, 1.8);
    audio?.tone?.(1480, 0.09, 'square', 0.05, -300);
    audio?.tone?.(740, 0.16, 'triangle', 0.08, -120, 0.01);
  } else if (a.name === 'smelt' && crossed(prev, u, BLOW_AT)) {
    const x = P.x + f.x * 1.4;
    const z = P.z + f.z * 1.4;
    fx.burst(x, P.y + 1, z, FLAME, 8, 1.6, 0.08, 0.6, -2, 1.4);
    audio?.noise?.(0.22, 0.09, 380, 0.6);
  }
}
