import { specialIn, specialPath, specialWind } from '../data/bossSpecials.js';
import { keysAt } from './blow.js';
import { lay, lift, showMark } from './bossMarks.js';
import { monsterDice } from './monsterDice.js';
import { BODY, RIG } from './bossSpecialPoses.js';
import { SHOWS } from './bossSpecialFx.js';

/**
 * A boss's signature attack as every screen shows it (src/data/bossSpecials.js has what it is, server/world.js runs it).
 *
 * World 1 says which state the boss is in and sends `sp`: where it stood, faced and aimed, and the number of the cast.
 * From those alone every screen lays the same marks, moves the boss through the same poses and throws the same fire at the
 * same moments. `m.special` is the cast that is showing; its clock `s` is seconds from the start of the strike, below
 * zero in the windup.
 */

const mix = (a, b, k) => {
  const out = {};
  for (const key of Object.keys(a)) out[key] = a[key] + (b[key] - a[key]) * k;
  return out;
};

/** Nothing it draws may stop the monster: a screen without all the effects (a test, the model viewer) goes on. */
const safe = (c, fn) => {
  try {
    fn();
  } catch (e) {
    c.failed ||= e;
  }
};

/** World 1 says the boss is now in `state`, and has been for `age` seconds. Called with every word of it. */
export function noteSpecial(m, state, age = 0) {
  const now = specialIn(m.type, state);
  const c = m.special;
  if (!now) {
    if (c && !c.over) {
      c.over = true;
      // Stunned out of it: what has not landed yet will not.
      c.broken = c.phase === 'wind' || c.s < c.sp.strike - 0.2;
      if (c.broken) clearMarks(c);
    }
    return;
  }
  const at = m.serverSp;
  if (!at || at.length !== 6) return;
  // The row a screen keeps of a monster can still hold the last cast's `sp` when the next one's state comes: a cast
  // begins once, when its own arrives.
  if (at.join() !== m.specialCast) return begin(m, now, at, age);
  if (!c || c.over) return;
  if (now.phase !== c.phase) {
    c.phase = now.phase;
    c.s = age;
  }
  // A screen that stood still a moment catches up with World 1's clock.
  const s = c.phase === 'wind' ? Math.min(-1e-4, age - c.wind) : age;
  if (Math.abs(s - c.s) > 0.25) c.s = s;
}

function begin(m, { sp, phase }, [x, z, yaw, ax, az, n], age) {
  dropSpecial(m);
  m.specialCast = [x, z, yaw, ax, az, n].join();
  const g = m.game;
  const wind = specialWind(sp, m.enraged || m.hp < m.maxHp / 2);
  const b = { x, z, yaw, ax, az };
  // The marks lie on the floor the hunters fight on (Grandiose's own ground is the water below it).
  const floor = Number(g?.world?.heightAt?.(ax, az));
  const c = {
    sp, b, n, wind, phase, m, g,
    s: phase === 'wind' ? Math.min(-1e-4, age - wind) : age,
    y: Math.max(m.y || 0, Number.isFinite(floor) ? floor : -Infinity),
    show: SHOWS[m.type] || {}, over: false, broken: false, gone: 0, started: false,
    dice: monsterDice(m, 'special', n),
  };
  c.marks = sp.marks(b).map((mark, i) => ({ mark, i, mesh: null, landed: mark.at < c.s - 0.3 }));
  m.special = c;
  safe(c, () => {
    for (const k of c.marks) if (!k.landed && g?.scene) k.mesh = lay(g.scene, k.mark, c.y + 0.07 + k.i * 0.002, c.show.color ?? 0xff4a3a);
  });
  // Named over its head, as an enraged boss is.
  if (phase === 'wind') safe(c, () => g.hud.floatText(...g.screenOf(m.x, m.y + (m.hover || 0) + (c.show.plate || 6), m.z), `${sp.title}!`, 'gold'));
}

function clearMarks(c) {
  for (const k of c.marks) {
    if (k.mesh) lift(k.mesh);
    k.mesh = null;
  }
}

/** Take the attack off the screen at once: the boss fell, or is out of sight. */
export function dropSpecial(m) {
  const c = m.special;
  if (!c) return;
  clearMarks(c);
  safe(c, () => c.end?.());
  m.special = null;
}

/** One frame of it: the clock, the marks, and what comes off the boss and the ground. */
export function tickSpecial(m, dt) {
  const c = m.special;
  if (!c) return;
  c.s += dt;
  if (c.phase === 'wind') c.s = Math.min(-1e-4, c.s);
  if (c.broken) c.gone += dt;
  if (c.broken ? c.gone > 0.4 : c.s > c.sp.strike + 1.4) return void dropSpecial(m);
  if (c.broken) return void (c.end && (safe(c, c.end), c.end = null));
  // Carried by its attack, it goes by the clock, not by where World 1 last said it was.
  if (c.sp.move && c.phase === 'strike' && !c.over) {
    [m.x, m.z] = specialPath(c.sp, c.b, c.s);
    const ground = Number(c.g?.world?.heightAt?.(m.x, m.z));
    if (Number.isFinite(ground)) m.y = ground;
  }
  if (!c.started) {
    c.started = true;
    safe(c, () => c.show.start?.(c));
  }
  safe(c, () => c.show.tick?.(c, dt));
  for (const k of c.marks) {
    if (!k.landed && c.phase === 'strike' && c.s >= k.mark.at) {
      k.landed = true;
      safe(c, () => c.show.land?.(c, k.mark, k.i));
    }
    if (k.mesh && !showMark(k.mesh, k.mark, c.s, c.wind)) {
      lift(k.mesh);
      k.mesh = null;
    }
    // Photo mode shows no warnings on the ground (FX.update).
    if (k.mesh && m.game.fx?.photoMode) k.mesh.visible = false;
  }
}

// ------------------------------------------------------------------------------------------------ the body

/** How much of the pose shows: all of it, unless a stun has just broken it off. */
const share = (c) => (c.broken ? Math.max(0, 1 - c.gone / 0.35) : 1);

/** The keys of a track either side of now, for `rows` of [when, value, ease]. */
const between = (c, rows) => keysAt(rows, c.s, c.wind, c.sp.wind);

/** A boss on the swordsman's rig: the pose he is in, from `stand`, the way he stands between blows. Null when he is in none. */
export function rigPose(m, stand) {
  const c = m.special;
  const rows = c && RIG[m.type];
  if (!rows) return null;
  const [a, b, k] = between(c, (c.rows ||= rows()));
  const pose = mix(a || stand, b || stand, k);
  return share(c) < 1 ? mix(stand, pose, share(c)) : pose;
}

/** For a boss with poses of another make (src/entities/throneLordAI.js): [from, to, k] out of his own table of them. */
export function specialKeys(m, rows) {
  return m.special ? between(m.special, rows) : null;
}

/** Take back what the last frame added, before the body is posed again. */
export function undoSpecialPose(m) {
  const list = m.specialAdds;
  if (!list?.length) return;
  for (const [o, axis, v] of list) o[axis] -= v;
  list.length = 0;
}

const still = { y: 0, x: 0, z: 0, spin: 0 };
/** Add this frame of it to the body as it stands. Returns what to add to the root: { y, x, z, spin }. */
export function addSpecialPose(m) {
  const c = m.special;
  const pose = c && BODY[m.type];
  if (!pose || !m.model?.parts) return still;
  const w = share(c);
  const list = (m.specialAdds ||= []);
  const put = (o, axis, v) => {
    if (!o || !Number.isFinite(v)) return;
    o[axis] += v * w;
    list.push([o, axis, v * w]);
  };
  const root = { y: 0, x: 0, z: 0, spin: 0, side: 0 };
  pose({
    p: m.model.parts, s: c.s, root,
    k: (...rows) => {
      const [a, b, u] = between(c, rows);
      return a + (b - a) * u;
    },
    add: (o, axis, v) => put(o?.rotation, axis, v),
    shift: (o, axis, v) => put(o?.position, axis, v),
  });
  if (root.side) put(m.model.root.position, 'x', root.side);
  return { y: root.y * w, x: root.x * w, z: root.z * w, spin: root.spin * w };
}

/** The light in it: it gathers through the windup and goes out of it with the blow. Low enough that a dark den still shows its hide and its armor through it. */
export function glowSpecial(m) {
  const c = m.special;
  const f = c?.show.flare;
  const em = m.model?.mat?.emissive;
  if (!f || !em || c.broken || m.flash > 0) return;
  const u = c.phase === 'wind' ? 1 + c.s / c.wind : 0;
  const k = 0.14 * (c.phase === 'wind' ? u * u * (0.75 + 0.25 * Math.sin(c.s * 34)) : Math.max(0, 1 - c.s / (c.sp.strike * 0.6)));
  if (k > 0.01) em.setRGB(f[0] * k, f[1] * k, f[2] * k);
}
