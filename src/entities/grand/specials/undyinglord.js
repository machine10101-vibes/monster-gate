import { blaze, later, scatter } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { LOOKS } from '../looks.js';

/**
 * Lord Sangrave's signature attack, the Night Swallows (src/data/bossSpecials.js): `rig` as RIG in
 * src/entities/bossSpecialPoses.js (his stances are src/entities/grand/sangrave.js's, and so is what becomes of him in between), `body` how far
 * off the floor he is, `show` as SHOWS in src/entities/bossSpecialFx.js.
 *
 * He shuts the cloak on himself, and there is nothing in it. What was in it goes round the hunter in a ring and comes
 * in, and when it has come all the way in he is standing there with the sword in the floor.
 */
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const L = LOOKS.bats;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const soft = (u) => u * u * (3 - 2 * u);

/** Between these he is not in the hall; and when he is down. */
export const NIGHT = [0.06, 1.02];
export const LANDS = 1.25;
/** What he does all the while, by the seconds of his strike: src/entities/grand/sangrave.js has the stances of it, and writes them in here. */
export const SWALLOWS = { rows: [], more: [] };
export const rig = () => SWALLOWS.rows;

export const body = ({ s, root }) => {
  const back = NIGHT[1];
  if (s >= back && s < LANDS) root.y += 1.5 * (1 - ((s - back) / (LANDS - back)) ** 2);
};

export const show = {
  color: 0xc8142c, flare: [0.5, 0.04, 0.08], plate: 7.4,
  tick(c) {
    const { g, m, b } = c;
    if (c.phase === 'wind') {
      // What light there is goes into the cloak.
      for (const { R } of monsterEvents(m, 'nightin', 46)) {
        const [a, d] = [R() * TAU, 3 + R() * 4];
        const [dx, dy, dz] = [cos(a) * d, 0.4 + R() * 5 - 2.6, sin(a) * d];
        g.vfx.spark(b.x + dx, c.y + 2.6 + dy, b.z + dz, -dx / 0.42, -dy / 0.42, -dz / 0.42, [L.hi, L.hue, L.deep][(R() * 3) | 0], 0.15, 0.42, 0);
      }
      for (const { R } of monsterEvents(m, 'nightmist', 9)) g.vfx.plume(b.x + (R() - 0.5) * 3, c.y + 0.2, b.z + (R() - 0.5) * 3, { color: [L.deep, L.dust], count: 1, spread: 0.8, out: 0.8, up: 1.2, size: 1.3, life: 1.1, grow: 2, alpha: 0.5, lift: 0.7 });
      return;
    }
    if (!c.burst && c.s >= NIGHT[0]) {
      c.burst = true;
      if (c.s < 0.5) {
        g.vfx.plume(b.x, c.y + 1.6, b.z, { color: [L.deep, L.dust, 0x2a0810], count: 16, spread: 1.5, out: 3.2, up: 2.6, size: 1.7, life: 1, grow: 2.2, alpha: 0.7, lift: 1.2 });
        g.vfx.ring(b.x, c.y + 0.2, b.z, { color: L.hue, r0: 0.5, r1: 6, life: 0.4, thick: 0.3 });
        g.audio.tone(260, 0.8, 'sawtooth', 0.12, 640);
        for (let k = 0; k < 6; k++) later(g, k * 0.12, () => g.audio.tone(1900 + ((k * 7) % 5) * 180, 0.1, 'triangle', 0.05, -600));
      }
    }
    // The dark under them, and it closes too.
    if (c.s < LANDS) {
      const r = 11 - soft(clamp((c.s - 0.1) / 1.1)) * 9;
      for (const { R } of monsterEvents(m, 'nightring', 34)) {
        const a = R() * TAU;
        g.vfx.plume(b.ax + sin(a) * r, c.y + 0.3 + R() * 1.6, b.az + cos(a) * r, { color: [L.deep, 0x2a0810], count: 1, spread: 0.7, out: 0.6, up: 0.9, size: 1.5, life: 0.6, grow: 1.7, alpha: 0.55 });
      }
    }
  },
  land(c, k, i) {
    const { g } = c;
    if (k.r0) {
      const mid = (k.r0 + k.r) / 2;
      g.vfx.ring(k.x, c.y + 0.16, k.z, { color: L.hue, r0: k.r, r1: k.r0, life: 0.36, thick: 0.3 });
      for (let n = 0; n < 14; n++) {
        const a = (n / 14) * TAU + i * 0.3;
        const [x, z] = [k.x + sin(a) * mid, k.z + cos(a) * mid];
        // They go through it, and what they go through is cut.
        g.vfx.slashArc(x, c.y + 1.2, z, a + PI / 2, { radius: 2, thick: 0.8, sweep: 1.7, color: n % 2 ? L.hi : 0xe01830, life: 0.24 });
        if (n % 2) scatter(g, x, c.y + 0.8, z, [L.hue, L.deep, 0xe01830], 7, 4, 0.13, 0.8, 6, 3);
      }
      g.vfx.crack(k.x, k.z, 2.4, { life: 3 });
      g.audio.tone(480 - i * 90, 0.5, 'sawtooth', 0.13, -300);
      g.audio.tone(60, 0.4, 'square', 0.14, -16);
    } else {
      const B = LOOKS.blood;
      g.vfx.ring(k.x, c.y + 0.14, k.z, { color: B.hue, r0: 0.6, r1: k.r * 1.15, life: 0.5, thick: 0.34 });
      g.vfx.ring(k.x, c.y + 0.3, k.z, { color: 0xffd0c8, r0: 0.3, r1: k.r * 0.8, life: 0.3, thick: 0.4, gain: 0.8 });
      g.vfx.crack(k.x, k.z, k.r, { hot: B.hue, life: 5 });
      g.vfx.scorch(k.x, k.z, k.r, 0x1a0408, 0.6, 6);
      g.vfx.flash(k.x, c.y + 2, k.z, B.hue, 7, 0.4, 24);
      blaze(g, k.x, c.y, k.z, k.r * 0.5, [B.hi, B.hue], { n: 8, size: 1.2 });
      for (let n = 0; n < 10; n++) {
        const a = (n / 10) * TAU;
        g.vfx.prism(k.x + sin(a) * k.r * 0.72, c.y, k.z + cos(a) * k.r * 0.72, { kind: 'light', color: B.hue, core: 0xffc0b8, w: 0.7, h: 3.4 + (n % 3), taper: 0.3, rise: 0.06, hold: 0.16, fall: 0.4, alpha: 0.85 });
      }
      g.vfx.plume(k.x, c.y + 0.4, k.z, { color: [L.deep, L.dust], count: 12, spread: 2, out: 4.6, up: 1.4, size: 1.5, life: 1.2, grow: 2.2, ring: true, alpha: 0.6 });
      scatter(g, k.x, c.y + 0.8, k.z, [B.hi, B.hue, B.deep], 34, 8, 0.16, 1.1, 10, 6);
      g.audio.tone(36, 0.9, 'square', 0.24, -12);
      g.audio.tone(130, 0.6, 'sawtooth', 0.14, -80);
      if (g.player?.pos && Math.hypot(g.player.pos.x - k.x, g.player.pos.z - k.z) < 40) g.shake(0.85);
    }
  },
};
