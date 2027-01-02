import { Group, MeshBasicMaterial } from 'three';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { CLUB, FARROW_U as U, farrowsForm } from '../farrowsForm.js';
import { boom, chime, later, rise, scatter, thud } from '../looks.js';
import { BOARDS, BULBS, FLAMES } from '../showPaint.js';

/**
 * The signature attack of Tick and Tumble, the Flying Finish (src/data/bossSpecials.js): `rig` as RIG in src/entities/bossSpecialPoses.js (what the two of them do is in
 * src/entities/grand/farrows.js, which writes it in here), `stage` what comes down after her, `show` as SHOWS in src/entities/bossSpecialFx.js.
 *
 * He makes a step of his hands. She goes up, and the clubs with her, and there is nothing over the ring but the dark. Then there is a light on the floor, and him running
 * for it, looking up; and she is there, on his shoulders, where it said she would be. The clubs are a little after her.
 */
const { cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
/** When she is out of sight, when she is in it again, and when the clubs are in their hands. */
export const GONE = [0.22, 0.6, 1.72];
export const LANDS = 0.85;
/** When the clubs are down, and when they have sprung up off the boards again. */
const DOWN = 1.3;
const SPRINGS = 1.42;
export const FLIES = { rows: [], more: [] };
export const rig = () => FLIES.rows;

let hung = null;
const SCALE = 1.6;
/** One of the clubs, and the fire on it. */
export const lighted = () => { const g = new Group(); const j = (hung ||= hangForm(farrowsForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint; j(j(g, [0, 0, 0], 'club'), [0, CLUB.wick, 0], 'flame'); return g; };

export function stage(put, s, c) {
  if (s < 0.9 || s > GONE[2]) return;
  c.marks.slice(1).forEach(({ mark: k }, i) => {
    const down = (s - 0.94) / (DOWN - 0.94);
    if (down <= 0) return;
    // Straight down, fire first; and up off it, over and over, and in to them.
    if (down < 1) return void put(`club${i}`, lighted, k.x, c.y + 0.9 + 15 * (1 - down), k.z, { rx: PI, ry: i, s: SCALE * 1.15 });
    const u = max(0, (s - SPRINGS) / (GONE[2] - SPRINGS));
    put(`club${i}`, lighted, k.x + (c.b.ax - k.x) * u * 0.86, c.y + 0.9 + u * 2.2 + 5 * sin(PI * min(1, u)), k.z + (c.b.az - k.z) * u * 0.86, { rx: PI + u * TAU * 1.5, ry: i + u * 2, s: SCALE });
  });
}

export const show = {
  color: 0xffb050, flare: [0.42, 0.2, 0.05], plate: 9.4,
  tick(c) {
    const { g, m, b, y } = c;
    const e = { x: m.x, y: y + 0.1, z: m.z };
    if (c.phase === 'wind') {
      rise(m, FLAMES, e, { rate: 34, r: 2, up: 3.4, size: 0.12, key: 'gathers' });
      // A roll on the drum.
      const n = floor((c.s + 9) / 0.06);
      if (c.rolls !== n && c.s > -0.85) { c.rolls = n; g.audio.tone(150 + 12 * (n % 2), 0.05, 'square', 0.05 + 0.05 * (1 + c.s), -30); }
      return;
    }
    if (!c.thrown) {
      c.thrown = true;
      if (c.s < 0.4) {
        g.vfx.ring(b.x, y + 0.14, b.z, { color: FLAMES.hue, r0: 0.4, r1: 3.6, life: 0.4, thick: 0.24 });
        g.vfx.streak({ x: b.x, y: y + 3, z: b.z }, { x: b.x, y: y + 17, z: b.z }, { color: FLAMES.hue, width: 1, life: 0.5 });
        for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.vfx.streak({ x: b.x + sin(a) * 0.8, y: y + 3, z: b.z + cos(a) * 0.8 }, { x: b.x + sin(a) * 1.3, y: y + 15, z: b.z + cos(a) * 1.3 }, { color: k % 2 ? FLAMES.hi : FLAMES.hue, width: 0.24, life: 0.55 }); }
        g.audio.tone(300, 0.5, 'triangle', 0.2, 1300);
      }
    }
    // A spot of light on the boards, from nowhere that you can see; and it does not move.
    if (c.s < LANDS) {
      for (const { R } of monsterEvents(m, 'spot', 80)) { const [a, d] = [R() * TAU, 3.4 * Math.sqrt(R())]; g.fx.emit(b.ax + sin(a) * d, y + 0.3 + R() * 7, b.az + cos(a) * d, 0, -1.4, 0, R() < 0.5 ? BULBS.hi : 0xb8d8ff, 0.08, 0.7, 0); }
      if (c.s > 0.58 && !c.falls) { c.falls = true; g.vfx.streak({ x: b.ax, y: y + 16, z: b.az }, { x: b.ax, y: y + 4, z: b.az }, { color: 0xfff4dc, width: 0.9, life: 0.34 }); g.audio.tone(1500, 0.3, 'triangle', 0.14, -1200); }
    } else if (c.s < DOWN) for (const { mark: k } of c.marks.slice(1)) for (const { R } of monsterEvents(m, `rains${floor(k.x * 9)}`, 24)) g.fx.emit(k.x + (R() - 0.5), y + 1 + 15 * max(0, 1 - (c.s - 0.94) / (DOWN - 0.94)) + R(), k.z + (R() - 0.5), 0, 2 * R(), 0, R() < 0.4 ? FLAMES.hi : FLAMES.hue, 0.15, 0.5, 0);
  },
  land(c, k, i) {
    const { g, y } = c;
    if (!i) {
      boom(g, BOARDS, k.x, y, k.z, k.r, { k: 1, light: 6 });
      g.vfx.ring(k.x, y + 0.3, k.z, { color: 0xfff4dc, r0: 0.5, r1: k.r * 1.1, life: 0.5, thick: 0.3 });
      for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU; scatter(g, k.x + sin(a) * 1.6, y + 0.4, k.z + cos(a) * 1.6, [BULBS.hi, BULBS.hue, 0xd8585a], 6, 4, 0.14, 1, 7, 4); }
      g.vfx.flash(k.x, y + 3, k.z, 0xfff0c8, 8, 0.4, 22);
      thud(g, 44, 180, 0.28);
      later(g, 0.06, () => chime(g, 660, 0.16, 4));
      g.shake(0.8);
      return;
    }
    boom(g, FLAMES, k.x, y, k.z, k.r, { k: 0.8, crack: i % 2 === 1, light: i < 3 ? 4 : 0 });
    g.audio.tone(90 + 14 * i, 0.3, 'square', 0.12, -40);
    if (i === 1) { thud(g, 60, 240, 0.2); g.shake(0.4); }
  },
};
