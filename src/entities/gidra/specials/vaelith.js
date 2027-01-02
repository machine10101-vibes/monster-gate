import { monsterEvents } from '../../monsterDice.js';
import { beam, boom, chime, gather, hoop, lane, later, scatter, thud } from '../../grand/looks.js';
import { GIDRA_LOOKS } from '../looks.js';
import { SEVEN, spire } from '../vault.js';

/**
 * Vaelith's signature attack, The Light Comes Apart (src/data/bossSpecials.js): what it looks like, as SHOWS in src/entities/bossSpecialFx.js takes it. White light comes
 * down on it out of the roof. It goes in at the chest and out by the wings, a pane at a time: red on the one side and violet on the other, and the five that are between.
 * Each leaves a wall of its own colour standing where it went. When there are seven of them, it has them all back, at once.
 *
 * How the body goes through it is `special` in src/entities/gidra/bosses/vaelith.js.
 */
const TAU = Math.PI * 2;
const { cos, min, sin } = Math;
const [L, GLASSY] = [GIDRA_LOOKS.prism, GIDRA_LOOKS.glass];
const TOGETHER = 1.65;
/** The seven notes that go with the colours. */
const NOTES = [262, 294, 330, 392, 440, 523, 587];

const where = (m, id, up = 0) => { const e = m.model.parts[id].matrixWorld.elements; return { x: e[12] + e[4] * up, y: e[13] + e[5] * up, z: e[14] + e[6] * up }; };
/** The far end of pane `i` (0 red to 6 violet) of its wing on that `side`, 'L' or 'R'. */
export function paneTip(m, i, side) {
  const e = m.model.parts[`vane${i}${side}`].matrixWorld.elements;
  const [a, l] = [0.52 + i * 0.357, 2 - i * 0.13];
  const [x, y] = [sin(a) * l * (side === 'L' ? 1 : -1), cos(a) * l];
  return { x: e[12] + e[0] * x + e[4] * y, y: e[13] + e[1] * x + e[5] * y, z: e[14] + e[2] * x + e[6] * y };
}
const along = (c, yaw, d, up = 0) => ({ x: c.b.x + sin(yaw) * d, y: c.y + up, z: c.b.z + cos(yaw) * d });
const shaft = (g, K, p, w, h, hold, alpha = 0.6) => g.vfx.prism(p.x, p.y, p.z, { color: K.hue, core: K.hi, w, h, rise: 0.12, hold, fall: 0.35, taper: 0.5, alpha, kind: 'light' });

export const show = {
  color: L.hue, flare: [0.3, 0.3, 0.3], plate: 15,
  tick(c) {
    const { g, m, s, y } = c;
    if (c.phase === 'wind') {
      gather(m, GLASSY, where(m, 'chest'), { rate: 60, r: 7, size: 0.17, key: 'white' });
      // What comes down for it.
      if (s > -0.55 && !c.lit) { c.lit = true; shaft(g, GLASSY, { x: c.b.x, y, z: c.b.z }, 3.4, 30, 0.9, 0.5); g.audio.tone(1046, 1.2, 'sine', 0.1, 300); }
      return;
    }
    if (s > TOGETHER) return;
    // And what there is in the air of each colour that is out.
    const out = min(7, 1 + Math.floor((s - 0.1) / 0.17));
    for (const { R } of monsterEvents(m, 'apart', 70)) {
      const i = (R() * out) | 0;
      const p = along(c, c.b.yaw + (i - 3) * 0.42, 4 + R() * 19, 0.3 + R() * 2);
      g.fx.emit(p.x + (R() - 0.5) * 3, p.y, p.z + (R() - 0.5) * 3, 0, 1.5 + R() * 2.4, 0, SEVEN[i].chips[(R() * 2) | 0], 0.14 + R() * 0.1, 0.8, -0.6);
    }
  },
  land(c, k, i) {
    const { g, m, b, y } = c;
    const heart = where(m, 'chest', 0.3);
    if (i < 7) {
      const K = SEVEN[i];
      beam(g, GLASSY, { x: b.x, y: y + 26, z: b.z }, heart, 1.6, 0.16);
      for (const side of ['L', 'R']) { const tip = paneTip(m, i, side); beam(g, K, heart, tip, 0.9, 0.24); beam(g, K, tip, along(c, k.yaw, 9, 0.4), 1.2, 0.26); g.vfx.flash(tip.x, tip.y, tip.z, K.hue, 3, 0.2, 14); }
      beam(g, K, along(c, k.yaw, 3, 0.9), along(c, k.yaw, 24, 0.5), 4, 0.42);
      lane(g, K, b.x, y, b.z, k.yaw, 3, 24, 4, { secs: 0.1, k: 0.5, tear: true });
      // Its wall, lower at this end than at that.
      for (let n = 0; n < 5; n++) later(g, 0.02 * n, () => {
        const p = along(c, k.yaw, 12.6 + n * 2.5);
        const off = (n % 2 ? 1 : -1) * 0.8;
        spire(g, K, p.x + cos(k.yaw) * off, y, p.z - sin(k.yaw) * off, 0.9 + 0.1 * n, 3 + n * 0.75, { hold: TOGETHER - 0.1 - i * 0.17 - 0.02 * n, fall: 0.2 });
        if (n % 2 === 0) shaft(g, K, p, 2.2, 7 + n, 0.25, 0.4);
      });
      g.audio.tone(NOTES[i], 0.9, 'triangle', 0.15, -8);
      g.audio.tone(NOTES[i] * 2, 0.5, 'sine', 0.08, 12);
      g.audio.tone(70, 0.2, 'square', 0.1, -26);
      g.shake(0.24);
      return;
    }
    // All of them back; and white again.
    boom(g, GLASSY, b.x, y, b.z, 11, { k: 1.4, light: 9 });
    hoop(g, L, b.x, y, b.z, 5, 11, { secs: 0.14, n: 14, k: 0.7 });
    shaft(g, GLASSY, { x: b.x, y, z: b.z }, 5, 30, 0.2, 0.45);
    SEVEN.forEach((K, n) => {
      const yaw = b.yaw + (n - 3) * 0.42;
      beam(g, K, along(c, yaw, 24, 1), heart, 1.8, 0.36);
      for (let t = 0; t < 5; t++) { const p = along(c, yaw, 12.6 + t * 2.5, 1.6 + t * 0.3); scatter(g, p.x, p.y, p.z, K.chips, 9, 6, 0.24, 1.3, 7, 5); }
      later(g, 0.04 * n, () => g.vfx.ring(b.x, y + 0.16 + n * 0.3, b.z, { color: K.hue, r0: 2, r1: 12.4 - n * 0.8, life: 0.8, thick: 0.18 }));
      // A crown of them, right round.
      for (const t of [0, 1]) later(g, 0.03 + 0.012 * n, () => { const a = b.yaw + ((n + t * 7) / 14) * TAU; const p = along(c, a, n % 2 ? 9.2 : 7); spire(g, K, p.x, y, p.z, 1.2, n % 2 ? 3.4 : 4.8, { hold: 0.5 }); });
    });
    thud(g, 32, 220, 0.34);
    chime(g, 523, 0.15, 7);
    g.shake(1);
  },
};
