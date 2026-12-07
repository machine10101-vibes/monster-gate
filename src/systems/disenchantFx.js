import { ESSENCE_GRADES } from '../data/enchanting.js';

/**
 * How disenchanting looks. The hunter kneels with the piece cupped in both hands (the 'disenchantN' pose in
 * src/entities/skillPoses.js, N the essence grade, 1 to 5); motes of that grade's colour are drawn out of it and
 * swirl in toward the hands, tighter and faster as the bar fills; when it fills, the piece breaks apart in a burst
 * of essence. The pose goes to other screens with the hunter's act (castAnim), so each screen draws the motes from
 * its own copy of the hunter; the burst goes as a hunter_fx ('disen'). Looks only.
 */

/** The cast's body animation name for an essence grade (1 to 5). */
export const disenchantAnim = (grade) => `disenchant${Math.max(1, Math.min(5, grade | 0))}`;

/** The essence grade a cast animation name carries, or 0 when it is not a disenchant. */
export function disenchantGradeOf(anim) {
  const m = /^disenchant([1-5])$/.exec(String(anim || ''));
  return m ? Number(m[1]) : 0;
}

const colorsOf = (grade) => {
  const g = ESSENCE_GRADES[Math.max(1, Math.min(5, grade | 0)) - 1];
  return [g.hi, g.lo, 0xffffff];
};

/** Where the cupped hands are: a little in front of the kneeling hunter, at chest height. */
function handsOf(p) {
  const yaw = Number(p.yaw) || 0;
  const fx = p.facing?.x ?? Math.sin(yaw);
  const fz = p.facing?.z ?? Math.cos(yaw);
  return { x: p.pos.x + fx * 0.42, y: p.pos.y + 0.78, z: p.pos.z + fz * 0.42 };
}

/**
 * One frame of the motes while a disenchant cast runs on `p` (the local hunter or another hunter's figure).
 * `game` needs vfx; `dt` in seconds.
 */
export function tickDisenchantFx(game, p, dt) {
  const grade = disenchantGradeOf(p?.castAnim);
  const v = game?.vfx;
  if (!grade || !(p.castT > 0) || !v || !p.pos) return;
  const u = Math.max(0, Math.min(1, 1 - p.castT / Math.max(0.01, p.castDur || p.castT)));
  const h = handsOf(p);
  const cols = colorsOf(grade);
  // The piece itself glowing in the hands, brighter as it gives up its magic.
  v.glowNow?.(h.x, h.y, h.z, cols[0], 0.35 + u * 0.35, 0.6 + u * 0.8);
  p._disenT = (p._disenT || 0) + dt;
  const every = 0.07 - u * 0.035;
  while (p._disenT >= every) {
    p._disenT -= every;
    p._disenN = ((p._disenN || 0) + 1) % 4096;
    // Motes start on a ring round the hunter and are pulled in and up toward the hands, swirling as they come.
    const a = p._disenN * 2.39996 + (game.time || 0) * (1.5 + u * 3);
    const r = 0.95 - u * 0.45;
    const sx = h.x + Math.cos(a) * r;
    const sz = h.z + Math.sin(a) * r;
    const sy = h.y - 0.55 + (p._disenN % 5) * 0.12;
    const life = 0.55;
    const swirl = 1.6 + u * 1.4;
    const vx = (h.x - sx) / life - Math.sin(a) * swirl;
    const vz = (h.z - sz) / life + Math.cos(a) * swirl;
    const vy = (h.y - sy) / life;
    v.spark(sx, sy, sz, vx, vy, vz, cols[p._disenN % 2], 0.05 + u * 0.03, life, 0, 0.6);
  }
}

/** The piece breaking apart into essence: a flash, a ring and a fountain of the grade's colour. */
export function disenchantBurst(game, p, grade) {
  const v = game?.vfx;
  if (!v || !p?.pos) return false;
  const h = handsOf(p);
  const cols = colorsOf(grade);
  v.flash?.(h.x, h.y, h.z, cols[0], 3.2, 0.3);
  v.glow?.(h.x, h.y, h.z, cols[0], 1.4, 0.45, { grow: 1.2 });
  v.sparks?.(h.x, h.y, h.z, cols, 26 + grade * 4, 3.2, 0.07, 0.8, -1.5, 1.2);
  v.ring?.(p.pos.x, p.pos.y + 0.08, p.pos.z, { r0: 0.2, r1: 1.6 + grade * 0.15, life: 0.55, color: cols[0] });
  game.fx?.burst?.(h.x, h.y, h.z, cols, 14, 2.4, 0.06, 0.7, -1, 1);
  return true;
}
