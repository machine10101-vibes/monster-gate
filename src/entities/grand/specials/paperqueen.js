import { Group, MeshBasicMaterial } from 'three';
import { clamp, lerp, ramp, smooth } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { LOOKS, later, scatter } from '../looks.js';
import { QUEEN_U as U, SQUARE, chessmen } from '../paperqueenForm.js';

/**
 * Vellora's signature attack, Checkmate (src/data/bossSpecials.js): `rig` as RIG in src/entities/bossSpecialPoses.js (her stances are in
 * src/entities/grand/paperqueen.js, which writes them in here), `stage` the board and who stands on it, `show` as SHOWS in src/entities/bossSpecialFx.js.
 *
 * She turns the black side of her to the hunter, and a board of five by five is laid round them, square by square. The sceptre comes down on the floor. And out of every
 * square that is hers a castle gets up, a row at a time. The white ones are quite safe: she would not cheat.
 */
const { cos, floor, max, PI, sin } = Math;
const L = LOOKS.brass;
export const CHECKS = { name: 'checkmate', rows: [] };
export const rig = () => CHECKS.rows;
/** How far about she is turned: the black queen has this one. */
export const turnedAt = (s) => PI * smooth(ramp(-1.15, -0.75, s)) + PI * smooth(ramp(0.95, 1.3, s)) * (s < 1.3 ? 1 : 0) - (s >= 1.3 ? PI : 0);
/** When the row that square `i` is in goes up. */
const rowAt = (i) => 0.15 + floor(i / 5) * 0.13;
const SIZE = 4 / (SQUARE * U);
const KING = 2.25;
/** The middle of it. */
const at = (c, i) => { const [d, e] = [(floor(i / 5) - 2) * 4, ((i % 5) - 2) * 4]; const { ax, az, yaw } = c.b; return [ax + sin(yaw) * d + cos(yaw) * e, az + cos(yaw) * d - sin(yaw) * e]; };

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(chessmen(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [light, dark, rook] = ['square0', 'square1', 'rook1'].map(piece);

export function stage(put, s, c) {
  const gone = ramp(1.5, 1.75, s);
  for (let i = 0; i < 25; i++) {
    const [x, z] = at(c, i);
    const hers = i % 2 === 0;
    const laid = smooth(ramp(-1.1 + i * 0.014, -0.94 + i * 0.014, s)) * (1 - gone);
    if (laid > 0) put(`q${i}`, hers ? dark : light, x, c.y + lerp(0.9, 0.02, laid) * (s < 0 ? 1 : 0.02), z, { ry: c.b.yaw + (1 - laid) * 1.2, s: max(0.02, SIZE * 0.985 * laid), sy: 0.8 });
    if (!hers) continue;
    const t = s - rowAt(i);
    if (t < -0.05 || t > 1.2) continue;
    // It comes up through its square faster than it need; settles; and is taken back.
    const up = t < 0.07 ? 1.12 * ramp(-0.05, 0.07, t) : 1 + 0.12 * (1 - ramp(0.07, 0.2, t));
    const tall = up * (1 - smooth(ramp(0.74, 1.1, t)));
    put(`r${i}`, rook, x, c.y - (1 - clamp(tall, 0, 1)) * 16.8 * U * KING * 1.3 + 0.04, z, { ry: c.b.yaw + 0.4 * (i % 3), s: KING, sy: KING * 1.3 * max(1, tall) });
  }
}

export const show = {
  color: 0xffc860, flare: [0.34, 0.26, 0.1], plate: 6.8,
  tick(c) {
    const { g, m, y } = c;
    if (c.phase === 'wind') {
      // A light goes along the lines of it as they are ruled.
      for (const { R } of monsterEvents(m, 'rules', 60)) {
        const [u, v, way] = [(R() - 0.5) * 20, floor(R() * 6) * 4 - 10, R() < 0.5];
        const [d, e] = way ? [u, v] : [v, u];
        const { ax, az, yaw } = c.b;
        g.fx.emit(ax + sin(yaw) * d + cos(yaw) * e, y + 0.12, az + cos(yaw) * d - sin(yaw) * e, 0, 0.9, 0, R() < 0.4 ? L.hi : L.hue, 0.09, 0.6, -0.3);
      }
      const n = floor((c.s + 1.1) / 0.07);
      if (c.s > -1.1 && n < 5 && c.ticked !== n) { c.ticked = n; g.audio.tone(520 + 70 * n, 0.08, 'triangle', 0.07, -60); }
      return;
    }
    if (!c.struck) { c.struck = true; g.audio.tone(70, 0.3, 'square', 0.2, -20); g.vfx.ring(c.b.x, y + 0.15, c.b.z, { color: L.hi, r0: 0.5, r1: 4, life: 0.3, thick: 0.2 }); g.shake(0.3); }
    if (!c.mate && c.s > 1.2) { c.mate = true; [392, 311, 196].forEach((f, i) => later(g, 0.12 * i, () => g.audio.tone(f, 0.5, 'triangle', 0.12, 0))); }
  },
  land(c, k, i) {
    const { g, y } = c;
    const [x, z] = at(c, i * 2);
    g.vfx.plume(x, y + 0.3, z, { color: [0x3a3a4a, 0xa8a090], count: 4, spread: 1.2, out: 2, up: 1.8, size: 1, life: 0.8, grow: 2, alpha: 0.5 });
    g.vfx.ring(x, y + 0.14, z, { color: L.hi, r0: 0.5, r1: 2, life: 0.32, thick: 0.2, gain: 0.9 });
    scatter(g, x, y + 0.5, z, [0x12121c, 0xe8e4d8, L.hue], 9, 5, 0.15, 0.9, 9, 5);
    if (i % 3 === 0 || i === 12) {
      const row = floor((i * 2) / 5);
      g.vfx.flash(x, y + 2, z, 0xffd080, 4, 0.24, 16);
      g.audio.tone(96 - row * 8, 0.3, 'square', 0.2, -30);
      g.audio.tone(330 + row * 66, 0.24, 'triangle', 0.1, 0);
      g.shake(i === 12 ? 0.8 : 0.45);
    }
  },
};
