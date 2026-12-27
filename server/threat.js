import { ROLE_EFFECTS } from '../src/data/groupFinder.js';
/**
 * Whom an instance's monster goes for. As a rule that is the nearest hunter. Where a group with roles is in the fight
 * (server/finderRuns.js) it is whoever has given it most cause: each blow counts for what it did, a tank's several times
 * over, and mending somebody for half of what it mended. `roleOf(id)`: a hunter's or a champion's role, or null.
 */
/** It turns to somebody new only when they have outdone the one it is after by this much. */
const SWITCH = 1.2;
/** What a tank's blow leaves the tank with over whoever stood highest. */
const HOLD = 1.3;
/** Left alone this long, it holds nothing against anybody. */
const FORGET_MS = 6000;

/** `by` has struck it for `amount`, or mended somebody it fights. */
export function provoke(monster, by, amount, role, t) {
  const threat = (monster.threat ||= new Map());
  let mine = (threat.get(by) || 0) + amount * (ROLE_EFFECTS[role]?.threat || 1);
  if (role === 'tank') for (const [id, n] of threat) if (id !== by) mine = Math.max(mine, n * HOLD + 1);
  threat.set(by, mine);
  monster.threatAt = t;
}

/** `by` has challenged it: it goes for them and nobody else for `ms`, and holds more against them than anybody after it. */
export function challenge(monster, by, t, ms) {
  provoke(monster, by, 0, 'tank', t);
  monster.challenged = { by, until: t + ms };
}

/** Whom it goes for, of those `near` enough, nearest first. */
export function targetFor(monster, near, roleOf, t) {
  if (!near.length) {
    if (monster.threat && t - (monster.threatAt || 0) > FORGET_MS) monster.threat = null;
    monster.targetId = null;
    return undefined;
  }
  let pick = near[0];
  if (monster.threat?.size && near.some((p) => roleOf(p.id))) {
    const of = (p) => monster.threat.get(p.id) || 0;
    const top = near.reduce((a, b) => (of(b) > of(a) ? b : a));
    const held = near.find((p) => p.id === monster.targetId);
    const caller = t < (monster.challenged?.until || 0) && near.find((p) => p.id === monster.challenged.by);
    if (caller) pick = caller;
    else if (of(top) > 0) pick = held && of(top) <= of(held) * SWITCH ? held : top;
  }
  monster.targetId = pick.id;
  return pick;
}
