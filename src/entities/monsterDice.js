// Shared dice for what a monster shows (src/engine/sparkDice.js). On World 1 the server drives every monster, and
// two hunters fighting the same one must see the same spray, debris, dust and shudder, so nothing a monster draws
// rolls a screen's own Math.random. A monster is known on every screen by its server id (actorId gives `m<id>`),
// and its moments are counted by what every screen is told alike:
//  - `stateN`: the server's count of the monster's state changes (`sq` in server/protocol.js monsterView), so a
//    windup, a strike or a death is one numbered moment everywhere;
//  - World 1's clock, for steady emitters (drips, sparks, dust while it charges) and for shudder.
// Offline AI decisions (which attack, where to wander) are not effects and keep Math.random.
import { actorDice, actorEvents } from '../engine/sparkDice.js';
import { worldSeconds } from '../world/worldClock.js';

const NONE = Object.freeze([]);

/** The numbered moment every screen agrees on for this monster: its server state count. */
export function momentOf(m) {
  return Number(m?.stateN) || 0;
}

/** Fixed dice for one moment of a monster (a strike landing, a windup starting, its fall): `name` tells them apart. */
export function monsterDice(m, name = '', count = momentOf(m)) {
  return actorDice(m, name, count);
}

/**
 * A steady emitter on World 1's clock: the events (each with its own dice `R`) that left since the last frame,
 * at the same world moments on every screen whatever the frame rate. Call it every frame so the clock keeps up;
 * `on` false gives none (the emitter is quiet) without saving up a burst for later.
 */
export function monsterEvents(m, name, rate, on = true, T = worldSeconds()) {
  return heldEvents(m, (m._emitters ||= {}), name, rate, on, T);
}

/**
 * monsterEvents for an emitter that belongs to something the monster made (a pool it spat, a gobbet in flight):
 * its clock is kept on `holder`, and `name` should say which one it is in words every screen agrees on (its spot).
 */
export function heldEvents(m, holder, name, rate, on = true, T = worldSeconds()) {
  const all = (holder._emitters ||= {});
  const st = (all[name] ||= {});
  // Not asked for a while (the emitter's pose was not being played): pick up at the present event, never a
  // burst of the ones missed meanwhile.
  if (!(T - (st.lastT ?? -Infinity) <= 0.2) && rate > 0) st.clk = Math.floor(T * rate) - 1;
  st.lastT = T;
  const ev = actorEvents(m, st, rate, name, 1, T);
  return on ? ev : NONE;
}

/** Shudder and flicker: fresh dice `rate` times a second of World 1's clock, the same on every screen. */
export function monsterJitter(m, name = 'jit', rate = 30, T = worldSeconds()) {
  return actorDice(m, name, Math.floor(T * rate));
}

/**
 * A monster's look-phase on World 1: its idle sway and breathing (`t + phase` in the animations) follow World 1's
 * clock plus a phase fixed by its id, so every screen shows it at the same point of its sway. `t` (time in the
 * current state) is left alone.
 */
export function clockPhase(m, T = worldSeconds()) {
  if (m.lookPhase == null) m.lookPhase = actorDice(m, 'phase', 0)() * 10;
  return m.lookPhase + (T % 3600) - (m.t || 0);
}

/**
 * A number of its own, 0 to 10, that never changes: for what tells one of its kind from the next (which way it likes to
 * look, when it next scratches). Not `m.phase`: on World 1 that is counted from how long this screen has seen the monster
 * in its state, and only `t + phase` is the same for everyone.
 */
export const ownPhase = (m) => m.lookPhase ?? m.phase ?? 0;
