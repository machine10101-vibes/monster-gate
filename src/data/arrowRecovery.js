/** Arrows shot at a monster can be picked up again from its body. Shared by the game and the World 1 server. */

import { ARROW_IDS } from './fletching.js';

/** The chance that each arrow shot at a monster can be used again. */
export const ARROW_RECOVERY_CHANCE = 0.5;
const ARROWS = new Set(ARROW_IDS);

export function isArrow(id) {
  return ARROWS.has(id);
}

/** Counts one more arrow into a tally ({ [arrow id]: shots }) and returns the tally. */
export function tallyArrow(tally, id) {
  const out = tally || {};
  if (isArrow(id)) out[id] = (out[id] || 0) + 1;
  return out;
}

/** Rolls every arrow of a tally on its own: [{ kind: 'good', id, amount }] for those that can be used again. */
export function recoverArrows(tally, random = Math.random) {
  const out = [];
  for (const id of ARROW_IDS) {
    let amount = 0;
    for (let i = 0; i < (tally?.[id] | 0); i++) if (random() < ARROW_RECOVERY_CHANCE) amount++;
    if (amount) out.push({ kind: 'good', id, amount });
  }
  return out;
}

/**
 * The monster an arrow is shot at, worked out as it leaves the bow: the nearest one on its line of flight, else the
 * hunter's target if the arrow goes its way, else the nearest one it passes close by. Null for a shot at nothing.
 */
export function arrowMark(monsters, shot, target = null) {
  const speed = Math.hypot(shot.vx, shot.vz);
  if (!(speed > 0)) return null;
  const range = speed * (shot.life || 1.3);
  let struck = null;
  let near = null;
  let aimed = null;
  for (const m of monsters || []) {
    if (!m || m.dead) continue;
    const dx = m.x - shot.x;
    const dz = m.z - shot.z;
    const r = (m.radius || 0.5) + (shot.r || 0);
    const along = (dx * shot.vx + dz * shot.vz) / speed;
    if (along < -r || along > range + r) continue;
    if (Math.abs((m.y || 0) - shot.y) > 5 + (m.hover || 0)) continue;
    const off = Math.abs(dx * shot.vz - dz * shot.vx) / speed;
    if (off <= r && (!struck || along < struck.along)) struck = { m, along };
    if (off <= r + 1 && (!near || along < near.along)) near = { m, along };
    if (m === target && off <= r + 3) aimed = m;
  }
  return struck?.m || aimed || near?.m || null;
}
