import { Group } from 'three';
import { clamp, ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { INK_LOOK as L, PAPER_LOOK } from '../inkPaint.js';
import { boom, lane, later, scatter } from '../looks.js';
import { AUTHOR_U as U, SCRAWL, WORDS, unfinishedForm } from '../unfinishedForm.js';

/**
 * The Unfinished Author's signature attack, The End (src/data/bossSpecials.js). They write four lines on the floor and go through them, one after another, all but a word of each; and
 * it is down to those four words, and whoever is standing between two lines can read them. Then the full stop comes down.
 *
 * `rig` as RIG in src/entities/bossSpecialPoses.js (their stances are with the rest of them, src/entities/grand/unfinished.js, which writes them in here); `stage`: what is written; `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { ceil, cos, max, PI, sin } = Math;
export const END_ROWS = { rows: [], more: [] };
export const rig = () => END_ROWS.rows;
const LONG = SCRAWL * U;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(unfinishedForm(), U)).joint(g, [0, 0, 0], id); return g; };
const [scrawl, stroke, drop, stop] = ['scrawl', 'stroke', 'drop', 'stop'].map(piece);
// (The first to be struck out is the one furthest from them; and it is read from there.)
const words = [...WORDS].reverse().map(piece);
const FALLS = 0.34;

export function stage(put, s, c) {
  const { b, marks } = c;
  const last = marks.at(-1).mark.at;
  const fades = 1 - ramp(last + 0.1, last + 0.34, s);
  const y = c.y + 0.02;
  marks.forEach(({ mark: k }, i) => {
    if (i === marks.length - 1) return;
    // A piece of a line: it is written along, and then there is a stroke through it, and there is nothing left of it.
    const n = max(1, ceil(k.l / LONG));
    const each = k.l / n;
    const row = i >> 1;
    const comes = ramp(-1.15 + row * 0.26, -0.8 + row * 0.26, s);
    for (let j = 0; j < n; j++) {
      const d = (j + 0.5) * each;
      const [x, z] = [k.x + sin(k.yaw) * d, k.z + cos(k.yaw) * d];
      const on = clamp(comes * n - j, 0, 1);
      const gone = ramp(k.at + 0.3, k.at + 0.6, s);
      if (on > 0.02 && gone < 1) put(`s${i}x${j}`, scrawl, x - sin(k.yaw) * (1 - on) * each * 0.5, y, z - cos(k.yaw) * (1 - on) * each * 0.5, { ry: k.yaw - PI / 2, sx: (each / LONG) * on, sy: 1, sz: 1 - gone });
      const cut = clamp(ramp(k.at - 0.06, k.at + 0.08, s) * n - j, 0, 1);
      const dries = ramp(k.at + 0.5, k.at + 0.9, s);
      if (cut > 0.02 && dries < 1) put(`k${i}x${j}`, stroke, x - sin(k.yaw) * (1 - cut) * each * 0.5, y + 0.06, z - cos(k.yaw) * (1 - cut) * each * 0.5, { ry: k.yaw - PI / 2, sx: (each / LONG) * cut, sy: 1 - 0.8 * dries, sz: 1 - dries });
    }
    // The word that is left, between the two halves of it.
    if (i % 2) return;
    const o = marks[i + 1].mark;
    const [x0, z0, x1, z1] = [k.x + sin(k.yaw) * k.l, k.z + cos(k.yaw) * k.l, o.x, o.z];
    if (comes > 0.5 && fades > 0.02) put(`w${row}`, words[row], (x0 + x1) / 2, y + 0.05 * ramp(k.at, k.at + 0.1, s), (z0 + z1) / 2, { ry: k.yaw - PI / 2, s: fades * ramp(0.5, 1, comes) });
  });
  const at = s - last;
  if (at > -FALLS && at < 0) put('drop', drop, b.ax, c.y + 3.2 + 16 * (1 - ((at + FALLS) / FALLS) ** 2), b.az, { s: 7 });
  else if (at >= 0 && at < 1.5) { const r = (5 / (20 * U)) * (0.5 + 0.5 * ramp(0, 0.07, at)) * (1 - ramp(0.8, 1.5, at)); put('stop', stop, b.ax, c.y + 0.03, b.az, { sx: r, sz: r, sy: 2.2 * (1 - 0.7 * ramp(0, 0.3, at)) }); }
}

export const show = {
  color: 0x8fa4e0, flare: [0.16, 0.18, 0.34], plate: 8,
  tick(c) {
    const { g, m, b } = c;
    if (c.phase === 'wind') {
      // It is being written; that is heard as well.
      for (const { R } of monsterEvents(m, 'writes', 60)) { const k = c.marks[(R() * 8) | 0].mark; const d = R() * k.l; g.fx.emit(k.x + sin(k.yaw) * d, c.y + 0.1, k.z + cos(k.yaw) * d, (R() - 0.5) * 2, 1.6, (R() - 0.5) * 2, L.chips[(R() * 3) | 0], 0.1, 0.5, 6); }
      for (const { R } of monsterEvents(m, 'scratch', 9)) g.audio.tone(1500 + 900 * R(), 0.07, 'sawtooth', 0.025, -500 + 900 * R());
      return;
    }
    if (c.s > 1.15 && c.s < 1.7) for (const { R } of monsterEvents(m, 'gathers', 60)) { const a = R() * PI * 2, r = 3 + 2.2 * R(); g.fx.emit(b.ax + sin(a) * r, c.y + 0.2, b.az + cos(a) * r, -sin(a) * 4, 3, -cos(a) * 4, L.chips[(R() * 3) | 0], 0.13, 0.5, 0); }
  },
  land(c, k, i) {
    const { g, y } = c;
    if (k.l) {
      lane(g, L, k.x, y, k.z, k.yaw, 0, k.l, k.w, { secs: 0.14, k: 0.6, tear: false, step: 2.6 });
      for (let d = 1; d < k.l; d += 2) scatter(g, k.x + sin(k.yaw) * d, y + 0.3, k.z + cos(k.yaw) * d, L.chips, 5, 4, 0.14, 0.7, 5, 3);
      if (i % 2) return;
      g.audio.tone(1900, 0.22, 'sawtooth', 0.07, -1500);
      g.audio.tone(330 * 0.84 ** (i / 2), 0.5, 'triangle', 0.16, -30);
      g.shake(0.26);
      return;
    }
    boom(g, L, k.x, y, k.z, k.r, { k: 1.5, light: 5 });
    for (let n = 0; n < 12; n++) { const a = (n / 12) * PI * 2; later(g, 0.02 * (n % 3), () => scatter(g, k.x + sin(a) * k.r * 0.8, y + 0.4, k.z + cos(a) * k.r * 0.8, n % 3 ? L.chips : PAPER_LOOK.chips, 9, 5, 0.18, 1.2, 7, 5)); }
    g.audio.tone(52, 0.9, 'square', 0.3, -16);
    g.audio.tone(104, 0.5, 'triangle', 0.24, -40);
    g.shake(1);
  },
};
