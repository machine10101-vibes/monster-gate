import { blowTime, strokeOf, worldBlow } from './blow.js';
import { crater, gust } from './impactFx.js';
import { strokeAt } from './strokes.js';
import { soilOf } from './strikeFx.js';

/**
 * How the two dragons (the Darksycle Dragon and Volcanum) strike on World 1, which gives them one plain attack: the
 * whole neck struck out like a snake's, the tail lashed right round, or both wings and all their weight brought down. One
 * of them may have strokes of its own instead (`strokes` among its ways).
 * Which it is comes from the dice every screen shares. How it moves them is in src/entities/dragonMoves.js; here is what
 * the ground feels of it. The Gate Wraith's swoop is here too.
 */
export const DRAGON_STROKES = ['bite', 'lash', 'slam'];

/** Which of them this blow is, or null when World 1 has it doing something else. */
export function dragonStroke(m) {
  const b = worldBlow(m);
  const all = m.model?.kin?.ways?.strokes || DRAGON_STROKES;
  return b && b.name === 'attack' ? all[strokeOf(m, all.length)] : null;
}

/** The dust, the wind and the broken ground of it, once as it lands. */
export function dragonLanded(m, dist = 99) {
  const kind = dragonStroke(m);
  const g = m.game;
  if (!kind || !g?.vfx || m.blow.wings || blowTime(m) < 0) return;
  m.blow.wings = true;
  const k = m.baseScale || 2;
  // A young one has not the weight to break the ground.
  const young = k < 1.6;
  const soil = soilOf(m.type);
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  try {
    if (kind === 'slam') {
      if (!young) crater(g, m.x + s * 1.9 * k, m.y, m.z + c * 1.9 * k, 1.5 * k, soil);
      for (const side of [-1, 1]) gust(g, m.x, m.y, m.z, m.yaw + side * 0.9, 2.6 * k, soil, { flip: side, wide: 0.6 });
      if (dist < (young ? 6 : 26)) g.shake?.(young ? 0.08 : 0.4);
    } else if (kind === 'lash') gust(g, m.x, m.y, m.z, m.yaw, 2.2 * k, soil, { wide: Math.PI, flip: -1, secs: 0.2 });
    m.model?.kin?.ways?.landed?.(m, kind);
    g.audio?.tone?.((kind === 'slam' ? 44 : 120) * (young ? 2.2 : 1), 0.3, kind === 'slam' ? 'square' : 'sawtooth', young ? 0.06 : 0.1, kind === 'slam' ? -14 : -70);
  } catch { /* the model viewer and node tests stub fx */ }
}

/**
 * The Gate Wraith's blow on World 1: it draws itself up and back, then swoops down out of the air at its hunter with
 * both hands before it, and drifts up again. Returns [turn forward, drop in metres].
 */
export function wraithSwoop(m) {
  const b = worldBlow(m);
  const s = b && blowTime(m);
  if (s == null || b.name !== 'attack') return [0, 0];
  const [, coil, end] = strokeAt(s, b.wind, { swing: 0.24, past: 0.06, hold: 0.16, back: 0.6 })('body');
  if (!b.raked && s >= -0.02) {
    b.raked = true;
    const v = m.game?.vfx;
    const [f, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
    try {
      // Both hands, crossing.
      for (const side of [-1, 1]) v.slashArc(m.x + f * 0.3, m.y + 1.25, m.z + c * 0.3, m.yaw, { radius: 1.75, thick: 0.95, sweep: 1.9, color: 0x9a5cff, hot: 0xf0e2ff, tilt: side * 0.85, flip: side, life: 0.3, sweepT: 0.12, tail: 0.94 });
      v.plume(m.x + f * 1.3, m.y + 1, m.z + c * 1.3, { color: [0x3a2458, 0x5a3a86], count: 7, spread: 0.4, out: 1.2, up: 0.4, size: 0.55, life: 0.8, grow: 2, alpha: 0.4, dir: { x: f * 2, z: c * 2 } });
    } catch { /* the model viewer and node tests stub fx */ }
  }
  return [-0.42 * coil + 0.78 * end, 0.22 * coil - end * Math.max(0.35, (m.hover || 1) * 0.75)];
}
