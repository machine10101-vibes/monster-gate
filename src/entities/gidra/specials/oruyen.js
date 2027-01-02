import { monsterEvents } from '../../monsterDice.js';
import { boom, chime, gather, hoop, later, scatter, thud } from '../../grand/looks.js';
import { BREAKER, fork, splash, spot } from '../jadeKit.js';
import { GIDRA_LOOKS } from '../looks.js';

/**
 * Oruyen's signature attack, The River Turns Over (src/data/bossSpecials.js): what it looks like, as SHOWS in src/entities/bossSpecialFx.js takes it. It goes round whoever
 * it has chosen, and the river comes up behind it, a wave at a time, and stays up. When there are nine of them it is at the top, looking down the middle; and then there is
 * no middle.
 *
 * How the body goes through it is `special` and `steer` in src/entities/gidra/bosses/oruyen.js.
 */
const TAU = Math.PI * 2;
const { cos, max, min, sin } = Math;
const [L, RIVER, MIST, STORM] = [GIDRA_LOOKS.jade, GIDRA_LOOKS.river, GIDRA_LOOKS.cloud, GIDRA_LOOKS.storm];
const CLOSES = 1.7;
/** How far round the one it has chosen it is, `s` seconds in, from the far side of them: at each mark as it lands. */
export const round = (s) => ((s - 0.1) / (0.14 * 9)) * TAU;
/** Five notes, over and over, and up. */
const NOTES = [196, 220, 262, 294, 330, 392, 440, 523, 587];

const pillar = (g, K, x, y, z, w, h, hold, alpha = 0.6) => g.vfx.prism(x, y, z, { color: K.hue, core: K.hi, w, h, rise: 0.1, hold, fall: 0.35, taper: 0.45, alpha, kind: 'light' });

/** The wave that comes up at the mark `k`, and stands there going round a little with the rest of them until the last of it comes down; and in they all go. */
function wave(c, k, i) {
  const { g, m, b, y } = c;
  const o = BREAKER();
  const from = c.s;
  const end = () => o.removeFromParent();
  o.rotation.order = 'YXZ';
  o.visible = false;
  g.scene.add(o);
  let s = c.s;
  g.vfx.add({
    update(dt) {
      s += dt;
      const gone = (s - CLOSES + 0.14) / 0.3;
      if (m.special !== c || c.broken || gone >= 1) return false;
      const up = min(1, (s - from) / 0.16);
      const inward = max(0, gone) ** 2;
      const a = b.yaw + (i / 9) * TAU + 0.26 * (s - from);
      const [x, z] = spot(b.ax, b.az, a, 7.6 - 5 * inward);
      o.visible = true;
      o.position.set(x, y - 3.6 * (1 - up) ** 2 - 2.6 * max(0, gone - 0.6), z);
      // First along the way it went, and then, all of them, to the middle.
      o.rotation.set(0.07 * sin(s * 11 + i * 2) + 0.5 * inward, a + Math.PI / 2 + (Math.PI / 2) * min(1, (s - from) / 0.5), 0);
      o.scale.set(1.24, (1.3 + 0.08 * sin(s * 9 + i * 3)) * (0.3 + 0.7 * up) * (1 - 0.5 * inward), 1.24);
      return true;
    },
    dispose: end,
  });
}

export const show = {
  color: L.hue, flare: [0.24, 0.5, 0.42], plate: 15,
  tick(c) {
    const { g, m, b, s, y } = c;
    if (c.phase === 'wind') {
      gather(m, RIVER, { x: b.x, y: y + 6, z: b.z }, { rate: 70, r: 7, size: 0.18, key: 'river' });
      // The floor is wet already, all round whoever it is.
      for (const { R } of monsterEvents(m, 'wells', 50)) { const [x, z] = spot(b.ax, b.az, R() * TAU, 4.6 + R() * 5); g.fx.emit(x, y + 0.1, z, 0, 1 + R() * 2, 0, [RIVER.hi, RIVER.hue, L.hue][(R() * 3) | 0], 0.12, 0.6, 2); }
      return;
    }
    if (s > CLOSES) return;
    // What it draws round after it, and how fast it has got by now.
    for (const { R } of monsterEvents(m, 'current', 130)) {
      const a = b.yaw + round(min(s, 1.36)) - R() * min(5.6, 0.6 + s * 4.4);
      const r = 5 + R() * 4.6;
      const [x, z] = spot(b.ax, b.az, a, r);
      const v = 7 + R() * 7;
      g.fx.emit(x, y + 0.2 + R() * 2.6, z, cos(a) * v - sin(a) * 2, 0.6 + R() * 1.6, -sin(a) * v - cos(a) * 2, [RIVER.hi, RIVER.hue, L.hue, MIST.hue][(R() * 4) | 0], 0.13 + R() * 0.12, 0.6, 1);
    }
    if (s > 1.3) for (const { R } of monsterEvents(m, 'eye', 90)) { const a = R() * TAU; const [x, z] = spot(b.ax, b.az, a, 4.6); g.fx.emit(x, y + 0.2, z, -sin(a) * 4 + cos(a) * 5, 6 + R() * 5, -cos(a) * 4 - sin(a) * 5, [L.hi, L.hue][(R() * 2) | 0], 0.15, 0.5, 0); }
  },
  land(c, k, i) {
    const { g, b, y } = c;
    if (i < 9) {
      const a = b.yaw + (i / 9) * TAU;
      boom(g, RIVER, k.x, y, k.z, k.r, { k: 0.8, light: i % 2 ? 0 : 4 });
      splash(g, k.x, y, k.z, k.r, 1.2);
      wave(c, k, i);
      pillar(g, i % 3 ? RIVER : L, k.x, y, k.z, 1.5, 7 + i * 0.5, 0.12);
      g.vfx.slashArc(b.ax, y + 0.5, b.az, a - 0.5, { radius: 8.4, thick: 2.4, sweep: 1.5, color: RIVER.hue, life: 0.4 });
      g.vfx.slashArc(b.ax, y + 2, b.az, a - 0.3, { radius: 7.2, thick: 1, sweep: 1.2, color: L.hi, life: 0.3 });
      g.audio.tone(NOTES[i], 0.8, 'triangle', 0.13, 14);
      g.audio.tone(NOTES[i] * 2, 0.4, 'sine', 0.06, -10);
      thud(g, 60, 340, 0.14);
      g.shake(0.24);
      return;
    }
    // And all of it at once, where they were.
    boom(g, L, k.x, y, k.z, k.r, { k: 1.8, light: 9 });
    splash(g, k.x, y, k.z, k.r * 1.5, 2.6);
    pillar(g, RIVER, k.x, y, k.z, 5.4, 26, 0.22, 0.7);
    pillar(g, L, k.x, y, k.z, 2.6, 34, 0.3, 0.8);
    hoop(g, L, k.x, y, k.z, 1, k.r, { secs: 0.1, n: 12, k: 0.8 });
    for (let n = 0; n < 9; n++) {
      const [x, z] = spot(k.x, k.z, b.yaw + (n / 9) * TAU + 0.2, 3.6);
      pillar(g, n % 2 ? RIVER : L, x, y, z, 1, 6 + (n % 3) * 2.4, 0.14, 0.7);
      const [fx, fz] = spot(k.x, k.z, b.yaw + (n / 9) * TAU, 4.4);
      fork(g, { x: fx * 0.4 + k.x * 0.6, y: y + 11, z: fz * 0.4 + k.z * 0.6 }, { x: fx, y: y + 0.1, z: fz }, 0.34);
      scatter(g, x, y + 1, z, [RIVER.hi, RIVER.hue, L.hue, MIST.hue], 10, 7, 0.22, 1.4, 10, 10);
    }
    // It goes on coming down for a while, but it is only water now.
    for (let n = 0; n < 4; n++) later(g, 0.05 + 0.09 * n, () => g.vfx.ring(k.x, y + 0.2 + n * 0.5, k.z, { color: n % 2 ? STORM.hue : RIVER.hi, r0: 1, r1: 4.6 - n * 0.3, life: 0.6, thick: 0.24 }));
    for (let n = 0; n < 24; n++) later(g, 0.2 + 0.03 * n, () => { const [x, z] = spot(k.x, k.z, n * 2.4, 1 + (n % 7)); scatter(g, x, y + 9 - (n % 4), z, [RIVER.hi, RIVER.hue], 4, 1.4, 0.12, 1.3, 11, 0); });
    thud(g, 30, 110, 0.46);
    chime(g, 392, 0.15, 7);
    g.audio.tone(1200, 1.2, 'sawtooth', 0.08, -1000);
    g.shake(1.1);
  },
};
