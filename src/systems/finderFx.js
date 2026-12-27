/**
 * What the role skills of a Group Finder group look like (ROLE_SKILLS in src/data/groupFinder.js), and somebody being
 * helped up. World 1 tells everybody near of each (`finder_skill`), so all of them see the same, in the group or not.
 */
import { ROLE_SKILLS } from '../data/groupFinder.js';

const LOOK = {
  tank: { color: 0x6fa8ff, hot: 0xdcebff, cls: 'blue' },
  healer: { color: 0x7fe89c, hot: 0xfff6c4, cls: 'gold' },
  dps: { color: 0xff7a5c, hot: 0xffe0b0, cls: 'crit' },
};
const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : 0);

function call(game, at, foes) {
  const v = game.vfx;
  const { color, hot } = LOOK.tank;
  const { reach } = ROLE_SKILLS.tank;
  for (let i = 0; i < 3; i++) v.ring(at.x, at.y + 0.12, at.z, { color: i === 1 ? hot : color, r0: 0.4, r1: reach * (0.75 + i * 0.12), life: 0.6 + i * 0.1, thick: 0.05, delay: i * 0.1, fill: i === 0 ? 0.14 : 0 });
  v.prism(at.x, at.y, at.z, { w: 1.2, h: 4.6, segs: 6, color, core: hot, rise: 0.12, hold: 0.2, fall: 0.5, taper: 0.45, alpha: 0.34, flicker: true });
  v.glow(at.x, at.y + 1.3, at.z, color, 4.5, 0.45, { grow: 0.7, gain: 0.7 });
  v.sparks(at.x, at.y + 0.9, at.z, [hot, color], 22, 6, 0.09, 0.8, 3, 1, 0.5);
  // From each foe to whoever called it.
  for (const m of foes) {
    const y = m.y + (m.hover || 0) + (m.height || 1.6) * 0.7;
    v.streak({ x: m.x, y, z: m.z }, { x: at.x, y: at.y + 1.3, z: at.z }, { color, width: 0.13, life: 0.45 });
    for (let i = 0; i < 2; i++) v.ring(m.x, y, m.z, { axis: 'cam', color, r0: 1.7 - i * 0.4, r1: 0.5, life: 0.4, thick: 0.1, delay: i * 0.09, ease: 'lin' });
  }
  game.audio?.tone?.(170, 0.34, 'sawtooth', 0.09, 60);
}
function circle(game, at, mended) {
  const v = game.vfx;
  const { color, hot } = LOOK.healer;
  const { reach } = ROLE_SKILLS.healer;
  v.ring(at.x, at.y + 0.12, at.z, { color: hot, r0: 0.3, r1: reach * 0.9, life: 0.8, thick: 0.04, fill: 0.16 });
  v.ring(at.x, at.y + 0.14, at.z, { color, r0: 0.3, r1: reach * 0.7, life: 0.7, thick: 0.05, delay: 0.12 });
  v.glow(at.x, at.y + 1.3, at.z, hot, 5, 0.5, { grow: 0.8, gain: 0.7 });
  for (const p of mended) lift(game, p);
  game.audio?.tone?.(520, 0.4, 'sine', 0.1, 260);
}
/** Light from the ground up, on somebody who is mended or gets up. */
function lift(game, p) {
  const v = game.vfx;
  const { color, hot } = LOOK.healer;
  v.prism(p.x, p.y, p.z, { w: 0.8, h: 3.4, segs: 6, color, core: hot, rise: 0.18, hold: 0.25, fall: 0.5, taper: 0.35, alpha: 0.42, flicker: true });
  v.ring(p.x, p.y + 0.12, p.z, { color: hot, r0: 0.2, r1: 1.7, life: 0.5, thick: 0.13, fill: 0.3 });
  v.sparks(p.x, p.y + 0.5, p.z, [hot, color], 14, 2.4, 0.08, 0.9, -1.5, 1.6, 1);
}
function weak(game, at, foe, ms) {
  const v = game.vfx;
  const { color, hot } = LOOK.dps;
  const mid = () => foe.y + (foe.hover || 0) + (foe.height || 1.6) * 0.55;
  const size = Math.max(1, (foe.height || 1.6) * 0.5);
  if (at) v.streak({ x: at.x, y: at.y + 1.3, z: at.z }, { x: foe.x, y: mid(), z: foe.z }, { color: hot, width: 0.14, life: 0.3 });
  const mark = (first) => {
    for (let i = 0; i < (first ? 3 : 2); i++) v.ring(foe.x, mid(), foe.z, { axis: 'cam', color: i ? color : hot, r0: size * (first ? 2.4 : 1.4) - i * 0.3, r1: size * 0.45, life: 0.45, thick: 0.08, delay: i * 0.1, ease: 'lin' });
    v.glow(foe.x, mid(), foe.z, color, size * (first ? 3.2 : 1.6), 0.4, { grow: 0.4, gain: 0.6 });
  };
  mark(true);
  v.sparks(foe.x, mid(), foe.z, [hot, color], 16, 4, 0.08, 0.6, 1);
  game.audio?.tone?.(880, 0.16, 'triangle', 0.09, -420);
  // For as long as it lasts, or the foe does.
  const until = Date.now() + ms;
  const beat = setInterval(() => {
    if (Date.now() >= until || foe.dead || game.finderWeak !== beat) clearInterval(beat);
    else mark(false);
  }, 700);
  game.finderWeak = beat;
}

/** Draws a `finder_skill` frame. `figureOf(id)`: a hunter or champion on this screen as { x, y, z }, or null. */
export function playFinderSkill(game, msg, figureOf) {
  if (!game?.vfx) return false;
  const ids = Array.isArray(msg.ids) ? msg.ids.slice(0, 16).map(String) : [];
  const at = figureOf(String(msg.caster_id || '')) || { x: num(msg.x), y: num(msg.y), z: num(msg.z) };
  const foes = () => (game.monsters || []).filter((m) => !m.dead && ids.includes(String(m.serverId)));
  const them = () => ids.map(figureOf).filter(Boolean);
  if (msg.role === 'up') { them().forEach((p) => lift(game, p)); return true; }
  if (msg.role === 'tank') call(game, at, foes());
  else if (msg.role === 'healer') circle(game, at, them());
  else if (msg.role === 'dps') { const [foe] = foes(); if (foe) weak(game, at, foe, Math.min(20_000, num(msg.ms))); }
  else return false;
  game.hud?.floatText?.(...game.screenOf(at.x, at.y + 2.5, at.z), ROLE_SKILLS[msg.role].name, LOOK[msg.role].cls);
  return true;
}
