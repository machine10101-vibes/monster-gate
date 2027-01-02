import { Group, MeshBasicMaterial } from 'three';
import { clamp, ramp, smooth } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { FOLD_U as U, PAGE, foldedBits } from '../foldedForm.js';
import { PAPER_LOOK as L } from '../inkPaint.js';
import { later, rise, scatter } from '../looks.js';

/**
 * Sir Crease's signature attack, Turn the Page (src/data/bossSpecials.js): `rig` as RIG in src/entities/bossSpecialPoses.js (his stances are in
 * src/entities/grand/foldedknight.js, which writes them in here), `stage` the page, `show` as SHOWS in src/entities/bossSpecialFx.js.
 *
 * The floor is a page too. He takes hold of the edge of it, and it comes up, all fourteen metres; it is slapped down in front of him; and then it is turned, over his
 * head, and comes down on the other side. It is as well to have read on.
 */
const { cos, PI, sin } = Math;
const TAU = PI * 2;
export const TURNS = { name: 'turnthepage', rows: [] };
export const rig = () => TURNS.rows;
/** It is flat in front of him, and behind him. */
export const FLAT = [0.2, 1.15];
const SIZE = 14 / (PAGE.r * U);
/** How high the edge that he has hold of goes, with his hands. */
const LIFT = 2.5;
const row = (s, ...rows) => { for (let i = 1; i < rows.length; i++) if (s < rows[i][0]) { const [[a, v], [b, w, hard]] = [rows[i - 1], rows[i]]; const k = clamp((s - a) / (b - a), 0, 1); return v + (w - v) * (hard ? k * k : smooth(k)); } return rows[rows.length - 1][1]; };
/** How far over it is (0 flat in front, PI flat behind), how much it bends, how high its near edge is, and how well he has hold of it. */
export function pageAt(s) {
  if (s < -1.2 || s > 1.72) return null;
  const th = row(s, [-0.68, 0], [-0.1, 1.5], [0, 1.52], [FLAT[0], 0, 1], [0.42, 0], [0.84, 1.5], [FLAT[1], PI, 1]);
  const bend = row(s, [-0.7, 0], [-0.46, -0.4], [-0.1, -0.05], [0, 0], [0.12, 0.34], [FLAT[0], 0], [0.42, 0], [0.62, -0.42], [0.9, -0.3], [1.06, -0.16], [FLAT[1], 0]);
  return { th, bend, y: LIFT * sin(th) + 0.06 - 0.5 * (1 - ramp(-1.2, -0.95, s)) - 0.5 * ramp(1.5, 1.72, s), held: ramp(-1, -0.8, s) * (1 - ramp(1.2, 1.45, s)) };
}

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(foldedBits(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const PAGES = [0, 1, 2].map((i) => piece(`page${i}`));
/** Each strip of it from the edge of the last. */
function strips(c, P) {
  const { x, z, yaw } = c.b;
  let [d, h] = [0, c.y + P.y];
  return PAGES.map((_, i) => {
    const a = clamp(P.th + P.bend * i, 0, PI);
    const at = { x: x + sin(yaw) * d, y: h, z: z + cos(yaw) * d, a };
    const long = (PAGE.at[i + 1] - PAGE.at[i]) * U * SIZE;
    d += cos(a) * long;
    h += sin(a) * long;
    at.end = { x: x + sin(yaw) * d, y: h, z: z + cos(yaw) * d };
    return at;
  });
}
export function stage(put, s, c) {
  const P = pageAt(s);
  if (P) strips(c, P).forEach((q, i) => put(`page${i}`, PAGES[i], q.x, q.y, q.z, { ry: c.b.yaw, rx: -q.a, s: SIZE, sy: 3 }));
}

export const show = {
  color: 0xe0b860, flare: [0.34, 0.27, 0.14], plate: 6.4,
  tick(c) {
    const { g, m, y } = c;
    const P = pageAt(c.s);
    if (!P) return;
    if (c.s < -0.7) { rise(m, L, { x: m.x, y: y + 0.1, z: m.z }, { rate: 40, r: 5, up: 1.6, size: 0.12 }); return; }
    // What was lying on it slides off, and the letters that were not dry.
    if (P.th > 0.1 && P.th < PI - 0.1) {
      const Q = strips(c, P);
      for (const { R } of monsterEvents(m, 'slides', 90)) {
        const q = Q[(R() * 3) | 0];
        const [k, e] = [R(), (R() - 0.5) * 18];
        g.fx.emit(q.x + (q.end.x - q.x) * k + cos(c.b.yaw) * e, q.y + (q.end.y - q.y) * k, q.z + (q.end.z - q.z) * k - sin(c.b.yaw) * e, 0, -0.6, 0, [0x1a1c2c, 0x1a1c2c, L.hi, L.hue][(R() * 4) | 0], 0.14, 0.9, 7);
      }
    }
    if (!c.up && c.s > -0.66) { c.up = true; g.audio.tone(130, 0.6, 'sawtooth', 0.09, 260); }
    if (!c.turns && c.s > 0.44) { c.turns = true; g.audio.tone(200, 0.7, 'sawtooth', 0.1, 420); g.audio.tone(900, 0.5, 'triangle', 0.05, -500); }
  },
  land(c, k, i) {
    const { g, y } = c;
    // The air that was under it goes out at the sides, and takes the dust with it.
    for (let n = 0; n < 15; n++) {
      const a = k.yaw + ((n + 0.5) / 15 - 0.5) * 2 * k.a;
      const [dx, dz] = [sin(a), cos(a)];
      g.vfx.plume(k.x + dx * 13, y + 0.3, k.z + dz * 13, { color: [L.dust, L.hue], count: 3, spread: 0.8, out: 1, up: 1, size: 1.3, life: 0.9, grow: 2, alpha: 0.5, dir: { x: dx * 3, z: dz * 3 } });
      if (n % 2) for (const r of [5, 10]) later(g, 0.02 + r * 0.004, () => scatter(g, k.x + dx * r, y + 0.4, k.z + dz * r, [L.hi, L.hue, 0x1a1c2c], 7, 4, 0.15, 1, 6, 4));
    }
    g.vfx.ring(k.x, y + 0.2, k.z, { color: L.hi, r0: 2, r1: k.r, life: 0.4, thick: 0.18, gain: 0.7 });
    for (const r of [4, 9]) g.vfx.flash(k.x + sin(k.yaw) * r, y + 2, k.z + cos(k.yaw) * r, 0xffdc98, 5, 0.26, 18);
    g.vfx.crack(k.x + sin(k.yaw) * 6, k.z + cos(k.yaw) * 6, 5, { life: 3 });
    g.audio.tone(52, 0.6, 'square', 0.24, -18);
    g.audio.tone(1500 - i * 300, 0.1, 'sawtooth', 0.12, -1200);
    g.audio.tone(150, 0.34, 'triangle', 0.14, -80);
    if (i) for (let n = 0; n < 5; n++) { const a = (n / 5) * TAU; scatter(g, k.x + sin(a) * 2, y + 3, k.z + cos(a) * 2, [L.hi, L.hue], 5, 2.4, 0.14, 1.2, 2, 2); }
    g.shake(0.85);
  },
};
