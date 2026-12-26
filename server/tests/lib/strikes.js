/**
 * Strike, and let the blow land: a strike is settled when the blade gets there (server/pvpStrikes.js), so the hall's
 * clock is run on until it has. Returns what World 1 told of it: the last pvp_hit on whoever it was meant for.
 *
 * `hall` has a clock `t` (ms), `world` and `pvp`; `by` is the fighter's session and `to` their opponent's id. `step` is
 * how far the clock goes between two looks. Champions in the match stand still for it, unless `live`.
 * A hall without a clock of its own (a World 1 started for the test) has the blow land at once instead.
 */
export function land(hall, by, to, { step = 33, live = false } = {}) {
  const match = hall.pvp.matches.get(by.pvpMatchId);
  const send = hall.world._send;
  let told = null;
  const minds = live ? [] : match.players.map((id) => hall.pvp.champions.get(id)).filter(Boolean).map((c) => [c, c.mind]);
  for (const [c] of minds) c.mind = null;
  hall.world._send = function relay(ws, type, data) {
    if (type === 'pvp_hit' && data.attacker === by.id && data.target === to && !data.dot && !data.skill && !data.pet) told = { type, ...data };
    return send.call(this, ws, type, data);
  };
  try {
    hall.pvp.attack(by, to);
    for (let i = 0; i < 60 && match.winner === undefined && match.swings.some((s) => s.by === by.id && s.to === to); i++) {
      if (Number.isFinite(hall.t)) hall.t += step;
      else for (const s of match.swings) s.at = 0;
      hall.pvp.tick();
    }
  } finally {
    hall.world._send = send;
    for (const [c, mind] of minds) c.mind = mind;
  }
  return told;
}
