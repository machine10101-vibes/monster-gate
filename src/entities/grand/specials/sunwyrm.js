import { LOOKS, beam, boom, chime, gather, hoop, lane, later, scatter } from '../looks.js';
import { monsterEvents } from '../../monsterDice.js';
import { gust } from '../../impactFx.js';

/**
 * Auronax's signature attack, the Twelve Strokes (src/data/bossSpecials.js). The Sun Engine strikes twelve through him: he
 * goes up off the floor and is the hand of the clock himself, an hour to a stroke with a dead stop at each, and breathes
 * the sun down every one of them; a ray is left standing at each hour he has told. At the last he drops on the dial.
 *
 * His poses are with the rest of him (src/entities/grand/bosses/sunwyrm.js); here are his ticks and his height off the
 * floor, `body` as BODY in src/entities/bossSpecialPoses.js, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const TAU = Math.PI * 2;
const { sin, cos, max, min } = Math;
const FIRST = 0.05;
const EVERY = 0.11;
const NOON = 1.65;
const L = LOOKS.sun;
const GOLD = LOOKS.brass;

/** How many hours round he is `s` seconds in: still on the hour, and over to the next in half the time between them. */
const hours = (s) => {
  const h = (s - FIRST) / EVERY;
  if (h <= 0) return 0;
  const n = Math.floor(h);
  if (n > 11) return 12;
  const u = min(1, max(0, (h - n - 0.45) / 0.5));
  return n + u * u * (3 - 2 * u);
};

export const body = ({ s, k, root }) => {
  root.spin += hours(s) * (TAU / 12);
  root.y += k([-0.04, 0], [0.12, 1.25, 'out'], [1.3, 1.5], [1.46, 2.5, 'out'], [NOON, 0, 'in'], [3, 0]);
};

/** The hours are laid from where he stood; this is a place `d` metres out along one of them. */
const along = (c, yaw, d, up = 0) => ({ x: c.b.x + sin(yaw) * d, y: c.y + up, z: c.b.z + cos(yaw) * d });
const ray = (g, p, w, h, hold) => g.vfx.prism(p.x, p.y, p.z, { color: L.hue, core: L.hi, w, h, rise: 0.05, hold, fall: 0.3, taper: 0.25, alpha: 0.85, kind: 'light' });

export const show = {
  color: 0xffb63a, flare: [0.42, 0.22, 0.02], plate: 15,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, L, { x: c.b.x, y: c.y + 5, z: c.b.z }, { rate: 70, r: 7, size: 0.18, key: 'noon' });
      // Dust off the floor round him as his wings take his weight.
      if (c.s > -0.5) for (const { R } of monsterEvents(m, 'updraught', 60)) {
        const a = R() * TAU;
        g.fx.emit(c.b.x + sin(a) * 5, c.y + 0.2, c.b.z + cos(a) * 5, sin(a) * 6, 1.4, cos(a) * 6, L.dust, 0.16, 0.6, 1);
      }
      return;
    }
    if (c.s < 1.3) for (const { R } of monsterEvents(m, 'handfire', 80)) {
      const yaw = c.b.yaw + hours(c.s) * (TAU / 12);
      const p = along(c, yaw, 9 + R() * 7, 0.4);
      g.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 2, 3 + R() * 3, (R() - 0.5) * 2, [L.hi, L.hue, L.deep][(R() * 3) | 0], 0.16 + R() * 0.14, 0.6, -1);
    }
  },
  land(c, k, i) {
    const { g, b, y } = c;
    if (i < 12) {
      const mouth = along(c, k.yaw, 10, 4.2);
      beam(g, L, mouth, along(c, k.yaw, 16.5, 0.3), 1.8, 0.24);
      lane(g, L, b.x, y, b.z, k.yaw, 3.5, 16.5, 2.4, { secs: 0.07, k: 0.55, tear: i % 3 === 0 });
      // The hour, told; the quarters stand taller. They all go out together, at noon.
      ray(g, along(c, k.yaw, 15.6), i % 3 ? 0.7 : 1.2, i % 3 ? 3.4 : 6, NOON - c.s);
      g.audio.tone(392 * 2 ** (i / 12), 0.5, 'triangle', 0.13, -16);
      g.audio.tone(98, 0.22, 'square', 0.1, -36);
      g.shake(0.16);
      return;
    }
    boom(g, L, b.x, y, b.z, 6, { k: 1.6, light: 8 });
    hoop(g, GOLD, b.x, y, b.z, 1.5, 6, { secs: 0.1, n: 12, k: 0.7 });
    g.vfx.prism(b.x, y, b.z, { color: L.hue, core: L.hi, w: 5.5, h: 24, rise: 0.06, hold: 0.22, fall: 0.6, taper: 0.55, alpha: 0.7, kind: 'light' });
    for (let n = 0; n < 12; n++) {
      const yaw = b.yaw + (n / 12) * TAU;
      later(g, 0.03, () => {
        const p = along(c, yaw, 15.6, 1);
        scatter(g, p.x, p.y, p.z, [L.hi, L.hue, GOLD.hue], 8, 5, 0.14, 0.9, 3, 4);
      });
    }
    for (let n = 0; n < 4; n++) gust(g, b.x, y, b.z, b.yaw + (n / 4) * TAU, 10, { chips: GOLD.chips, dust: GOLD.dust }, { wide: 1 });
    g.audio.tone(44, 1.1, 'square', 0.26, -16);
    chime(g, 523, 0.13, 6);
    g.shake(1);
  },
};
