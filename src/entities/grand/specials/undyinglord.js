import { blaze, later, scatter } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { LOOKS } from '../looks.js';
import { P, but } from '../track.js';
import { fly, swarm } from '../nightWings.js';

/**
 * Lord Sangrave's signature attack, the Night Swallows (src/data/bossSpecials.js): `rig` as RIG in
 * src/entities/bossSpecialPoses.js (rows of track.js poses), `body` what his own joints add, `show` as SHOWS in
 * src/entities/bossSpecialFx.js.
 *
 * He shuts the cloak on himself, and there is nothing in it. What was in it goes round the hunter in a ring and comes
 * in, and when it has come all the way in he is standing there with the sword in the floor.
 */
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const L = LOOKS.bats;
const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const soft = (u) => u * u * (3 - 2 * u);
/** When he is gone, and when he is back. */
const GONE = 0.06;
const BACK = 1.02;
const LANDS = 1.25;

export const rig = () => {
  const shut = P({ lean: 0.2, twist: 0.1, rx: -0.85, rz: -0.42, re: -1.75, rb: -1.45, aim: 1, ay: 0.3, lx: -1.15, lz: -0.5, le: -1.7, ll: -0.1, lr: 0.14, kl: 0.2, kr: 0.24, crouch: 0.12, open: -1, hx: 0.3 });
  const tight = but(shut, { lean: 0.42, crouch: 0.3, kl: 0.5, kr: 0.54, hx: 0.55 });
  const over = P({ lean: -0.16, rx: -2.5, rz: 0.1, re: -0.7, rb: 1.5, aim: 1, lx: -2.45, le: -0.75, grip: 1, ll: -0.5, lr: 0.3, kl: 0.9, kr: 1.0, open: 1.2, hx: 0.2 });
  const sunk = P({ lean: 0.4, rx: -1.15, rz: 0.1, re: -0.75, rb: 1.5, aim: 1, lx: -1.15, le: -0.75, grip: 1, ll: -1.2, lr: 0.34, kl: 1.3, kr: 1.45, crouch: 0.12, open: 1.1, hx: 0.3 });
  return [[-1.2, null], [-0.6, shut], [-0.05, tight], [0.1, tight], [0.9, over], [1.06, over], [LANDS, sunk, 'in'], [1.6, but(sunk, { lean: 0.46, hx: 0.5, open: 0.9 })], [2.4, null]];
};

export const body = ({ s, p, root }) => {
  // Between the two he is not there.
  if (s > GONE && s < BACK) p.hip.visible = false;
  if (s >= BACK && s < LANDS) root.y += 1.5 * (1 - ((s - BACK) / (LANDS - BACK)) ** 2);
};

const N = 34;
/** Where one of them is: round the hunter, in from the outer ring to the inner one, and shut on the middle. */
function place(c, i, s, out) {
  const { b } = c;
  const u = clamp((s - GONE - (i % 5) * 0.012) / 0.24);
  const a = i * 2.39996 + s * (3.4 + (i % 3) * 0.5) * (i % 2 ? 1 : 0.86);
  const lane = i % 2 ? 1 : 0;
  // The outer ring has gone by at .15, the next at .55, and they are on him at 1.25.
  const r = s < 0.4 ? 11 - lane * 2.4 : 11 - lane * 2.4 - soft(clamp((s - 0.3) / 0.35)) * 4 - soft(clamp((s - 0.75) / 0.5)) * (6.4 - lane * 2.2);
  const [x, z] = [b.ax + sin(a) * max(0.6, r), b.az + cos(a) * max(0.6, r)];
  const y = c.y + 1.1 + (i % 7) * 0.62 + sin(s * 7 + i) * 0.35 + soft(clamp((s - 0.8) / 0.4)) * 2.2;
  const k = soft(u);
  const from = [b.x, c.y + 2.2 + (i % 6) * 0.6, b.z];
  out.position.set(from[0] + (x - from[0]) * k, from[1] + (y - from[1]) * k, from[2] + (z - from[2]) * k);
  out.rotation.set(sin(s * 9 + i) * 0.16, a + PI / 2, -0.4 - lane * 0.2);
  return u > 0.02 && s < LANDS + 0.06 ? 1.25 + (i % 4) * 0.22 : 0;
}

export const show = {
  color: 0xc8142c, flare: [0.5, 0.04, 0.08], plate: 7.4,
  start(c) {
    const flock = swarm(N);
    c.flock = flock;
    c.g.scene.add(flock);
    c.end = () => {
      flock.removeFromParent();
      c.flock = null;
    };
  },
  tick(c) {
    const { g, m, b } = c;
    if (c.flock) fly(c.flock, c.s > GONE ? N : 0, (i, o) => place(c, i, c.s, o), c.s);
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
    if (!c.burst && c.s >= GONE) {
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
