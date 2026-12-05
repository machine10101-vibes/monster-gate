// Shared dice for what hunters see: on World 1 every screen must draw the same sparks, smoke, debris and jitter, so
// effects never roll each screen's own Math.random. Their dice come from what every screen already agrees on:
//  - sparkDice: the spot and kind of a one-off effect (a blow, a stroke, a shatter at that place).
//  - actorDice: one actor's own moment (the hunter's or monster's World 1 id, and a count such as a swing number).
//  - clockEvents: a steady emitter (sparks off a burning monster, smoke off a torch) on World 1's clock, so the
//    puffs leave at the same world moments with the same dice everywhere, whatever each screen's frame rate.
import { seedHash, seededRng } from '../world/ambientClock.js';
import { worldSeconds } from '../world/worldClock.js';

/** A whole number from any text (an actor's id, an effect's name). */
export function textSeed(text) {
  const s = String(text ?? '');
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h | 0;
}

const colorSeed = (color) => (Array.isArray(color) ? color.reduce((h, v) => (Math.imul(h, 31) + (v | 0)) | 0, 7) : typeof color === 'string' ? textSeed(color) : Number(color) | 0);

/** A run of fixed numbers 0..1 from a spot (to half a block), a colour, list of colours or name, and a count or salt. */
export function sparkDice(x, z, color, count = 0, salt = 0) {
  const spot = (Math.round((Number(x) || 0) * 2) * 73856093) ^ (Math.round((Number(z) || 0) * 2) * 19349663);
  return seededRng(spot, Math.floor(seedHash(colorSeed(color), count | 0, salt | 0) * 2147483647));
}

/**
 * The id every World 1 screen knows an actor by: a monster's server id, another hunter's id (RemoteHunter sets
 * netId on its figure), or for the local hunter their own id from the world.
 */
export function actorId(actor) {
  if (!actor) return '';
  if (actor.serverId != null) return `m${actor.serverId}`;
  if (actor.netId != null) return `h${actor.netId}`;
  const self = actor.game?.worldView?.localPlayerId?.();
  if (self) return `h${self}`;
  return `${actor.type || 'actor'}:${Math.round((actor.x ?? actor.pos?.x ?? 0) * 2)}:${Math.round((actor.z ?? actor.pos?.z ?? 0) * 2)}`;
}

/** Fixed dice for one moment of one actor: the same run on every screen for the same actor, name and count. */
export function actorDice(actor, name = '', count = 0) {
  return seededRng(textSeed(actorId(actor)) ^ textSeed(name), count | 0);
}

/**
 * The events a steady emitter gives off on World 1's clock since it was last asked: event k leaves at world time
 * k / rate on every screen. `state` is any object the caller keeps for this emitter; `key` names the emitter (an
 * actor id and what it emits). `density` below 1 (a lower graphics setting) keeps a fixed subset of the same events,
 * never different ones. Returns [{ k, age, R }] where R is that event's own dice.
 */
export function clockEvents(state, rate, key, density = 1, T = worldSeconds(), max = 8) {
  if (!(rate > 0)) return [];
  const now = Math.floor(T * rate);
  const last = state.clk == null || now - state.clk > max || now < state.clk ? now - 1 : state.clk;
  state.clk = now;
  const seed = typeof key === 'number' ? key | 0 : textSeed(key);
  const out = [];
  for (let k = last + 1; k <= now; k++) {
    if (density < 1 && seedHash(seed, k, 3) >= density) continue;
    out.push({ k, age: Math.max(0, T - k / rate), R: seededRng(seed, k) });
  }
  return out;
}

/** clockEvents for an actor: `name` tells this emitter from the actor's others. */
export function actorEvents(actor, state, rate, name = '', density = 1, T = worldSeconds()) {
  return clockEvents(state, rate, textSeed(actorId(actor)) ^ textSeed(name), density, T);
}
