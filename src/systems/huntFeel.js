/**
 * Small rules for how the hunt already plays: when a swing can be queued,
 * when a dodge should come up swinging, when the camera has to step in,
 * and where a quest mark sits on the north-up minimap.
 */

/** A press this far into a swing is kept for the next step. Earlier than this, the click that started the swing is still settling. */
export const SWING_BUFFER_AT = 0.12;

/** Gold and goods on the ground start drifting in at this distance, and are taken at the inner one. */
export const LOOT_MAGNET = 3.6;
export const PICKUP_REACH = 1.15;

export function swingBufferReady(stateT, stateDur) {
  const dur = Math.max(1e-4, Number(stateDur) || 0);
  return (Number(stateT) || 0) / dur >= SWING_BUFFER_AT;
}

/** Holding the button, or a queued press, continues a melee chain once the step can be cancelled. */
export function chainAttack({ buffered, held, item, hit, t, cancel, blocked }) {
  if (!hit || blocked) return null;
  if (!(t >= (Number(cancel) || 0.7))) return null;
  const next = buffered || (held && item?.kind === 'melee' ? item : null);
  return next?.kind === 'melee' ? next : null;
}

export function staminaDeny(kind, stamina) {
  const have = Number(stamina) || 0;
  if (kind === 'evade' && have < 18) return 'Not enough stamina to evade';
  if (kind === 'block' && have <= 4) return 'Not enough stamina to block';
  if (kind === 'attack' && have < 3) return 'Not enough stamina to swing';
  return '';
}

/** How long a toast stays up. Callers pass the time they mean; a missing time is a second and a half. */
export function toastHold(ms) {
  const n = Number(ms);
  const want = Number.isFinite(n) && n > 0 ? n : 1500;
  return Math.min(12000, want);
}

/** Stack a new floater above ones that just spawned on the same spot. */
export function placeFloat(x, y, recent, now = 0) {
  const list = (Array.isArray(recent) ? recent : []).filter((p) => now - p.t < 0.45);
  let n = 0;
  for (const p of list) {
    if (Math.hypot(p.x - x, p.y - y) < 36) n += 1;
  }
  list.push({ x, y, t: now });
  return { x, y: y - n * 16, recent: list.slice(-12) };
}

/** The health meter warns while the hunter is still up but under 28%. */
export function lowHealth(hp, max) {
  const m = Number(max) || 0;
  const h = Number(hp) || 0;
  return m > 0 && h > 0 && h / m <= 0.28;
}

/** Camera nudge when the hunter meets the ground. vy is the falling speed, negative downward. */
export function landPunch(vy) {
  if (!(vy < -4.5)) return 0;
  if (vy < -7) return 0.22;
  return 0.08;
}

/**
 * Shorten the camera boom where a ridge rises through the lens.
 * Never closer than 42% of the wanted distance, so the hunter stays in frame.
 */
export function cameraClearDist(look, yaw, pitch, dist, heightAt, steps = 10) {
  const span = Number(dist) || 0;
  if (span <= 1 || typeof heightAt !== 'function' || !look) return span;
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const sx = Math.sin(yaw) * cp;
  const sz = Math.cos(yaw) * cp;
  let clear = span;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const y = look.y + sp * span * t;
    const ground = Number(heightAt(look.x + sx * span * t, look.z + sz * span * t));
    if (Number.isFinite(ground) && y < ground + 1.35) {
      clear = span * ((i - 1) / steps);
      break;
    }
  }
  return Math.max(span * 0.42, Math.min(span, clear));
}

/** Where the current step sends the hunter: a visit place, or the NPC they still have to talk to. */
export function objectiveMark(step, { place, npcs } = {}) {
  if (!step) return null;
  if (step.kind === 'visit' && step.spot) {
    const p = place?.(step.spot);
    if (Number.isFinite(p?.x) && Number.isFinite(p?.z)) return { x: p.x, z: p.z, r: p.r || 8 };
  }
  if (step.kind === 'talk' && step.npc) {
    const n = (npcs || []).find((npc) => npc.id === step.npc || npc.def?.id === step.npc || npc.id === `npc-${step.npc}`);
    if (Number.isFinite(n?.x) && Number.isFinite(n?.z)) return { x: n.x, z: n.z, r: 6 };
  }
  return null;
}

/**
 * A point on the minimap toward (tx, tz). Inside the window it sits on the place.
 * Past the window it sits on the edge, still aimed the right way. span is the window in world units.
 */
export function edgeBearing(px, pz, tx, tz, span) {
  const dx = tx - px;
  const dz = tz - pz;
  const dist = Math.hypot(dx, dz);
  if (!(dist > 0) || !(span > 0)) return null;
  const half = span / 2;
  const lim = Math.max(Math.abs(dx), Math.abs(dz));
  const scale = lim > half ? half / lim : 1;
  return {
    x: px + dx * scale,
    z: pz + dz * scale,
    dist,
    offmap: lim > half,
  };
}
