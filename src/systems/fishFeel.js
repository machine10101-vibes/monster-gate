/**
 * How a fishing spot talks to the hunter, and when a catch should lead into the next cast
 * instead of putting the rod away.
 */

/** After a World 1 catch the spot goes down, then comes back. Wait at least this long before assuming it never did. */
export const SETTLE_FALLBACK = 2.5;

export function staysOnSpot(kind) {
  return kind === 'rod' || kind === 'net';
}

/**
 * The line under a fishing spot before you start.
 * `catches` are fish ids. `fishById` returns { name, level, tool, toolName }.
 * `hasTool(fish)` is whether this hunter may use that fish's tool.
 */
export function spotLine(catches, level, fishById, hasTool) {
  const rows = (catches || [])
    .map((id) => fishById(id))
    .filter((fish) => fish && Number.isFinite(fish.level))
    .sort((a, b) => a.level - b.level);
  const need = rows[0]?.level ?? 1;
  if ((Number(level) || 0) < need) return { ok: false, text: `Needs Fishing Lv ${need}` };
  const open = rows.filter((fish) => fish.level <= level && hasTool(fish));
  if (!open.length) {
    const locked = rows.find((fish) => fish.level <= level);
    if (locked?.tool === 'net' && locked.level <= 1) return { ok: false, text: 'Ask Mira for a small net' };
    const tool = locked?.toolName || 'fishing tool';
    return { ok: false, text: `Needs ${/^[aeiou]/.test(tool) ? 'an' : 'a'} ${tool}` };
  }
  const names = [...new Set(open.map((fish) => String(fish.name || 'fish').toLowerCase()))];
  const verb = names.length === 1 ? `catch ${names[0]}` : `fish for ${names.join(' or ')}`;
  return { ok: true, text: `F · ${verb}` };
}

/**
 * The nameplate while a session is running.
 * phase is cast, wait, bite, catch, settle, or work (a net).
 */
export function fishingStatus({ kind, phase, name, waitQ = 0, slip = '', site = '', netU = 0, liftAt = 0.62, spill = false } = {}) {
  const fish = String(name || 'fish').toLowerCase();
  const stop = 'Move to stop';
  if (phase === 'settle') {
    return {
      what: site === 'ice' ? 'The hole is settling' : 'The swim settles',
      note: 'Staying for the next one',
    };
  }
  if (phase === 'catch') return { what: `Landing a ${fish}`.replace(/ a ([aeiou])/, ' an $1'), note: spill ? 'No room in the bag' : 'Into the bag' };
  if (kind === 'net') {
    const lifting = netU >= liftAt;
    return {
      what: lifting ? `Lifting the net for ${fish}` : `Sweeping for ${fish}`,
      note: slip || stop,
    };
  }
  if (phase === 'cast') return { what: `Casting for ${fish}`, note: stop };
  if (phase === 'bite') return { what: `Hauling in a ${fish}`, note: 'Keep still' };
  if (phase === 'wait' && waitQ >= 0.72) return { what: `A twitch on the ${fish} line`, note: stop };
  if (phase === 'wait') return { what: `Waiting on ${fish}`, note: slip || 'The float sits · move to stop' };
  return { what: `Fishing for ${fish}`, note: stop };
}

/**
 * Advance a settle. The spot must be seen down (ready false) and then up again
 * before the next cast. If it never goes down, cast again after the fallback.
 */
export function nextCast(state, dt, ready) {
  if (state?.phase !== 'settle') return state;
  const settleT = (Number(state.settleT) || 0) + (Number(dt) || 0);
  const sawDown = !!state.sawDown || ready === false;
  const back = sawDown && ready !== false;
  const gaveUp = !sawDown && settleT >= SETTLE_FALLBACK && ready !== false;
  if (back || gaveUp) return { phase: 'cast', sawDown: false, settleT: 0, slip: '' };
  return { phase: 'settle', sawDown, settleT, slip: state.slip || '' };
}
