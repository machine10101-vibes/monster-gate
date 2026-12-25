import { blowTime, strokeOf, worldBlow } from './blow.js';
import { crater, gust } from './impactFx.js';
import { strokeAt } from './strokes.js';
import { soilOf } from './strikeFx.js';

/**
 * How the two dragons (the Darksycle Dragon and Volcanum) strike on World 1, which gives them one plain attack: the
 * whole neck struck out like a snake's, the tail lashed right round, or both wings and all their weight brought down.
 * Which it is comes from the dice every screen shares. How each moves Volcanum is here, and how it moves the Darksycle
 * Dragon in src/entities/darksycleAnim.js; the ground feels both alike. The Gate Wraith's swoop is here too.
 *
 * Each joint is laid over what the dragon was doing (Monster.poseFrame), by its share of the stroke, and is on its mark
 * at 0, the moment the blow lands (src/entities/blow.js).
 */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (u) => u * u * (3 - 2 * u);
export const DRAGON_STROKES = ['bite', 'lash', 'slam'];

/** [wound up, struck] for each joint. `legs`: how far the front and the hind legs reach, and how far their knees fold. */
const POSES = {
  bite: [
    { lean: -0.2, y: -0.16, neck: -0.42, head: -0.5, jaw: 0.95, wing: 1.1, sweep: 0.3, front: 0.2, knee: 0.1, back: -0.12 },
    { lean: 0.26, y: -0.34, neck: 0.5, head: 0.16, jaw: 0.02, wing: 0.35, sweep: 0.75, front: -0.62, knee: 0.34, back: 0.3 },
  ],
  lash: [
    { lean: -0.06, y: -0.22, neck: 0.1, head: 0.1, jaw: 0.3, wing: 0.9, sweep: 0.2, front: 0.1, knee: 0.2, back: -0.1 },
    { lean: 0.1, y: -0.12, neck: 0.12, head: 0.12, jaw: 0.7, wing: 0.5, sweep: 0.5, front: -0.1, knee: 0.1, back: 0.1 },
  ],
  slam: [
    { lean: -0.52, y: 0.62, neck: 0.12, head: 0.1, jaw: 0.8, wing: 1.35, sweep: 0.0, front: -0.7, knee: 0.75, back: 0.5 },
    { lean: 0.2, y: -0.42, neck: 0.1, head: -0.1, jaw: 0.9, wing: -0.42, sweep: 0.15, front: -0.4, knee: 0.3, back: 0.12 },
  ],
};
/** How the wings stand past the shoulder, wound up and struck: below 0 closed, above 0 stretched and bent up. */
const BEND = { bite: [-0.3, -0.62], lash: [-0.35, -0.5], slam: [0.08, 0.2] };
const HOW = { bite: { swing: 0.15, past: 0.1, hold: 0.2 }, lash: { swing: 0.3, late: 0.06, hold: 0.3 }, slam: { swing: 0.2, past: 0.08, hold: 0.34 } };

/** Which of the three this blow is, or null when World 1 has it doing something else. */
export function dragonStroke(m) {
  const b = worldBlow(m);
  return b && b.name === 'attack' ? DRAGON_STROKES[strokeOf(m, DRAGON_STROKES.length)] : null;
}

/** Lays the stroke over the pose; returns [the turn of the whole body, how far it rises or sinks]. */
export function poseDragonBlow(m, p) {
  const kind = dragonStroke(m);
  const s = kind ? blowTime(m) : null;
  if (s == null) return [0, 0];
  const wind = m.blow.wind;
  const share = strokeAt(s, wind, HOW[kind]);
  const [coil, end] = POSES[kind];
  const lay = (part, node, axis, k, sign = 1, more = 0) => {
    if (!node) return;
    const [a, b, c] = share(part);
    node.rotation[axis] = node.rotation[axis] * a + sign * (coil[k] * b + end[k] * c) + more * (1 - a);
  };
  lay('body', p.bodyG, 'x', 'lean');
  const [, yb, yc] = share('body');
  // It never rests on its feet for the stroke: the haunches give and take the weight.
  const drop = coil.y * yb + end.y * yc;
  const tremble = s < -0.16 ? Math.sin(s * 53) * 0.014 : 0;
  if (p.neck) lay('head', p.neck, 'x', 'neck', 1, tremble);
  lay('fore', p.head, 'x', 'head', 1, tremble + (p.neck ? 0 : (coil.neck * share('head')[1] + end.neck * share('head')[2]) * 0.6));
  // The jaws are wide until the last moment, then they shut.
  const shut = kind === 'bite' ? smooth(clamp((s + 0.045) / 0.06, 0, 1)) : null;
  if (shut != null && s > -0.15) p.jaw.rotation.x = 1.05 * (1 - shut) + 0.02;
  else lay('head', p.jaw, 'x', 'jaw');
  // It worries what it has hold of.
  if (kind === 'bite' && s > 0.03 && s < 0.34) (p.neck || p.head).rotation.y += Math.sin(s * 46) * 0.13 * (1 - s / 0.34);
  p.wings.forEach((w, i) => {
    const sgn = i ? 1 : -1;
    lay('arm', w, 'z', 'wing', sgn);
    lay('arm', w, 'y', 'sweep', sgn);
    // The wing past the shoulder (src/entities/dragonWing.js): half closed or stretched, and on the way down each joint
    // drags behind the one before it, its tip pushed up by the air.
    const [a, b, c] = share('blade');
    const drag = s > -0.2 && s < 0.12 ? Math.sin(((s + 0.2) / 0.32) * Math.PI) : 0;
    p.wingJoints[i].forEach((g, j) => {
      const give = j ? 1 : 0.7;
      g.rotation.z = g.rotation.z * a + sgn * give * (BEND[kind][0] * b + BEND[kind][1] * c + (kind === 'slam' ? 0.5 : 0.2) * drag);
      g.rotation.y = g.rotation.y * a + sgn * give * 0.2 * (kind === 'slam' ? b * 0.2 : c + b * 0.5);
    });
  });
  p.legs.forEach((l, i) => {
    const front = i < 2;
    lay('body', l, 'x', front ? 'front' : 'back', 1, (front ? -0.5 : 0.42) - p.bodyG.rotation.x * 0.5);
    const [a, b, c] = share('body');
    p.knees[i].rotation.x = p.knees[i].rotation.x * a + (front ? 1 : -1) * ((0.7 + coil.knee) * b + (0.5 + end.knee) * c);
  });
  if (kind !== 'lash') return [0, drop];
  // Coiled one way, then all the way round the other, and the tail comes last of all, straightening as it goes.
  const u = clamp((s + 0.24) / 0.46, 0, 1);
  const coiled = smooth(clamp((s + wind) / Math.max(0.05, wind - 0.24), 0, 1));
  p.tail.forEach((g, i) => {
    const whip = Math.sin(clamp(u * 1.25 - i * 0.06, 0, 1) * Math.PI);
    g.rotation.y = g.rotation.y * (1 - coiled) + coiled * ((1 - smooth(clamp(u * 3, 0, 1))) * 0.3 - whip * (0.16 + i * 0.05)) * (s > 0.3 ? clamp(1 - (s - 0.3) / 0.3, 0, 1) : 1);
    g.rotation.x = g.rotation.x * (1 - whip * 0.8);
  });
  return [s > 0.22 ? 0 : -0.62 * coiled * (1 - smooth(clamp(u * 2, 0, 1))) + smooth(u) * TAU, drop];
}

/** The dust, the wind and the broken ground of it, once as it lands. */
export function dragonLanded(m, dist = 99) {
  const kind = dragonStroke(m);
  const g = m.game;
  if (!kind || !g?.vfx || m.blow.wings || blowTime(m) < 0) return;
  m.blow.wings = true;
  const k = m.baseScale || 2;
  const soil = soilOf(m.type);
  const [s, c] = [Math.sin(m.yaw), Math.cos(m.yaw)];
  try {
    if (kind === 'slam') {
      crater(g, m.x + s * 1.9 * k, m.y, m.z + c * 1.9 * k, 1.5 * k, soil);
      for (const side of [-1, 1]) gust(g, m.x, m.y, m.z, m.yaw + side * 0.9, 2.6 * k, soil, { flip: side, wide: 0.6 });
      if (dist < 26) g.shake?.(0.4);
    } else if (kind === 'lash') gust(g, m.x, m.y, m.z, m.yaw, 2.2 * k, soil, { wide: Math.PI, flip: -1, secs: 0.2 });
    g.audio?.tone?.(kind === 'slam' ? 44 : 120, 0.3, kind === 'slam' ? 'square' : 'sawtooth', 0.1, kind === 'slam' ? -14 : -70);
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
