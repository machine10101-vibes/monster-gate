import { Group } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { INKBLOT as V, INKBLOT_U as U, inkblotForm } from '../inkblotForm.js';
import { INK_LOOK as L } from '../inkPaint.js';
import { boom, gather, lane, later, scatter } from '../looks.js';

/**
 * The Blot's signature attack, the Mirror Blot (src/data/bossSpecials.js). It lies open like a book with somebody standing on the fold: ink comes down on the one
 * side of them and, in the same moment, on the other, four times; and what has come down stands up on its edge, both sides of it, and is shut.
 *
 * How it goes itself is with the rest of it (src/entities/grand/inkblot.js); here is what lies on the floor, `stage`, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { abs, cos, floor, max, min, PI, sin } = Math;
const FOLD = 1.25;
const SHUT = 0.98;

let hung = null;
const half = (id) => () => { const g = new Group(); (hung ||= hangForm(inkblotForm(), U)).joint(g, [0, 0, 0], id); return g; };
const HALVES = [half('splatR'), half('splatL')];

/** A place `d` metres along the fold and `e` off it. */
const on = (c, d, e = 0) => [c.b.ax + sin(c.b.yaw) * d + cos(c.b.yaw) * e, c.b.az + cos(c.b.yaw) * d - sin(c.b.yaw) * e];

/** The four pairs of them, hinged on the fold: how big each has spread, and how far up they stand, all together. */
export function stage(put, s, c) {
  if (s < 0 || s > 1.66) return;
  const up = ramp(SHUT, FOLD, s) ** 1.6 * (PI / 2 - 0.05);
  const down = 1 - ramp(1.36, 1.64, s);
  for (const { mark: k, i } of c.marks.slice(0, 8)) {
    const grown = ramp(k.at - 0.02, k.at + 0.1, s);
    if (!grown) continue;
    // (From the fold to the middle of the blot, `k.r` across there.)
    const [dx, dz] = [k.x - c.b.ax, k.z - c.b.az];
    const [fwd, side] = [dx * sin(c.b.yaw) + dz * cos(c.b.yaw), dx * cos(c.b.yaw) - dz * sin(c.b.yaw)];
    const size = (k.r / (V.splat * U)) * grown * down;
    // One that lies further out than its arms reach is carried round the fold at the end of them.
    const far = (abs(side) - (V.splat * 1.6 * U * k.r) / (V.splat * U)) * grown;
    const e = side > 0 ? 1 : -1;
    const [x, z] = on(c, fwd, e * far * cos(up));
    put(`half${i}`, HALVES[side > 0 ? 1 : 0], x, c.y + 0.05 + 0.006 * i + far * sin(up), z, { ry: c.b.yaw, rz: e * up, s: max(0.01, size), sy: 2.4 });
  }
}

/** Its feet leave the floor as it is shut. */
export const body = ({ k, root }) => { root.y += k([1.06, 0], [1.2, 0.3, 'out'], [1.32, 0, 'in']); };

export const show = {
  color: 0x6a86d8, flare: [0.1, 0.16, 0.42], plate: 7,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, L, { x: m.x, y: c.y + 3, z: m.z }, { rate: 50, r: 5, size: 0.16, key: 'drawn' });
      // The fold: a crease in the floor, and the light off it.
      for (const { R } of monsterEvents(m, 'crease', 50)) { const [x, z] = on(c, -9 + R() * 18); g.fx.emit(x, c.y + 0.08, z, 0, 0.6 + R(), 0, [L.hi, 0xe8e0c8][floor(R() * 2)], 0.08, 0.6, -0.4); }
      return;
    }
    if (c.s > 0.9 && c.s < FOLD) for (const { R } of monsterEvents(m, 'lifts', 90)) {
      const u = ramp(SHUT, FOLD, c.s) * 1.4;
      const [d, e, far] = [-7 + R() * 15, R() < 0.5 ? -1 : 1, 2 + R() * 4.4];
      const [x, z] = on(c, d, e * far * cos(u));
      g.fx.emit(x, c.y + far * sin(min(1.5, u)), z, 0, -1, 0, R() < 0.25 ? L.hi : L.deep, 0.16, 0.7, 10);
    }
  },
  land(c, k, i) {
    const { g, b, y } = c;
    if (i < 8) {
      boom(g, L, k.x, y, k.z, k.r, { k: 0.8, crack: false, light: i % 2 ? 0 : 4 });
      if (i % 2) { g.audio.tone(130 + 30 * (i >> 1), 0.34, 'sine', 0.2, -70); g.audio.tone(60, 0.24, 'square', 0.1, -24); g.shake(0.2); }
      return;
    }
    lane(g, L, k.x, y, k.z, b.yaw, 0, k.l, k.w, { secs: 0.05, k: 1, tear: true });
    for (let n = 0; n < 9; n++) { const [x, z] = on(c, -8 + n * 2); g.vfx.plume(x, y + 1 + (n % 3), z, { color: [L.hue, L.deep], count: 4, spread: 0.5, out: 2.4, up: 3, size: 1, life: 0.9, grow: 2, alpha: 0.6 }); g.vfx.sparks(x, y + 2.4, z, [L.hue, L.deep, L.hi], 12, 7, 0.17, 1, 12, 5, 0.4); }
    g.vfx.flash(b.ax, y + 2, b.az, L.hi, 7, 0.34, 20);
    later(g, 0.3, () => { for (let n = 0; n < 7; n++) { const [x, z] = on(c, -7 + n * 2.3); scatter(g, x, y + 3.4, z, [L.hue, L.deep], 6, 2, 0.16, 1, 11, 1); } });
    g.audio.tone(44, 0.9, 'square', 0.26, -16);
    g.audio.tone(820, 0.12, 'sawtooth', 0.14, -700);
    g.audio.tone(110, 0.5, 'sine', 0.2, -50);
    g.shake(0.95);
  },
};
