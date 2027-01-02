import { Group, MeshBasicMaterial } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { FIRE_LOOK as F, LIME_LOOK as L } from '../gildPaint.js';
import { gather, hoop, lane, later, scatter } from '../looks.js';
import { RING_U as U, ringmasterForm } from '../ringmasterForm.js';

/**
 * Mister Midnight's signature attack, the Greatest Show There Is (src/data/bossSpecials.js). The cane comes down, and there are hoops of fire standing in the
 * ring, every other one; the whip, and there are the ones between; and his arms go out, and the tigers come through all of them at once.
 *
 * His stances are with the rest of him (src/entities/grand/ringmaster.js), which writes them in here: `rig` is RIG in src/entities/bossSpecialPoses.js. `stage` is what
 * stands in the ring, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
export const SHOW_ROWS = { rows: [], more: [] };
export const rig = () => SHOW_ROWS.rows;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(ringmasterForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [blaze, tiger] = ['firehoop', 'tiger'].map(piece);
/** The tigers: when they start, when they are at the end of it, and how far out that is. */
export const RUN = { from: 1.52, to: 1.98, far: 15 };
/** How far out one of them is, `s` seconds in. */
export const runs = (s) => 1 + (RUN.far - 1) * ramp(RUN.from, RUN.to, s);
const SIZE = 3.3;

export function stage(put, s, c) {
  if (s < -0.1 || s > 2.4) return;
  const t = c.m.t;
  const rings = c.marks.filter(({ mark: k }) => k.r0);
  const lines = c.marks.filter(({ mark: k }) => k.l);
  const out = runs(s);
  rings.forEach(({ mark: k }, i) => {
    const mid = (k.r0 + k.r) / 2;
    const up = ramp(k.at - 0.12, k.at + 0.08, s);
    lines.forEach(({ mark: w }, j) => {
      // Each burns till it has been gone through.
      const gone = s < RUN.from ? 0 : ramp(mid, mid + 1.6, out);
      const r = SIZE * up * (1 - gone) * (1 + 0.03 * sin(t * 19 + i + j * 2));
      put(`hoop${i}-${j}`, blaze, c.b.x + sin(w.yaw) * mid, c.y + 1.95 * up * (1 + 0.3 * gone), c.b.z + cos(w.yaw) * mid, { ry: w.yaw, rz: t * (j % 2 ? 0.7 : -0.7), s: r });
    });
  });
  if (s < RUN.from || s > RUN.to) return;
  const u = (s - RUN.from) / (RUN.to - RUN.from);
  const big = 2.5 * min(1, u * 6) * (1 - 0.7 * ramp(0.9, 1, u));
  lines.forEach(({ mark: w }, j) => put(`tiger${j}`, tiger, c.b.x + sin(w.yaw) * out, c.y + 1.15 + 0.75 * max(0, sin(u * PI * 2 + 0.4)), c.b.z + cos(w.yaw) * out, { ry: w.yaw, rx: -0.22 * cos(u * TAU + 0.4), s: big }));
}

const LINE = (c, yaw, d) => [c.b.x + sin(yaw) * d, c.b.z + cos(yaw) * d];
export const show = {
  color: 0xffc860, flare: [0.5, 0.26, 0.06], plate: 8.4,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, L, { x: m.x, y: c.y + 6, z: m.z }, { rate: 46, r: 6, size: 0.15, key: 'house' });
      // A roll on the drums.
      for (const { R } of monsterEvents(m, 'drumroll', 18)) g.audio.tone(108 + 10 * R(), 0.07, 'square', 0.05, -24);
      return;
    }
    if (c.s > RUN.from && c.s < RUN.to) for (const { R } of monsterEvents(m, 'tigers', 150)) {
      const yaw = c.b.yaw + Math.floor(R() * 6) * (TAU / 6);
      const [x, z] = LINE(c, yaw, max(0.5, runs(c.s) - 1.4 - R() * 1.6));
      g.fx.emit(x + R() - 0.5, c.y + 0.6 + 1.4 * R(), z + R() - 0.5, -sin(yaw) * 2, 1.6 * R(), -cos(yaw) * 2, [F.hi, F.hue, F.deep][Math.floor(R() * 3)], 0.14 + 0.1 * R(), 0.5, -1);
    }
  },
  land(c, k, i) {
    const { g, b, y } = c;
    if (k.r0) {
      hoop(g, F, b.x, y, b.z, k.r0, k.r, { secs: 0.1, n: k.r > 12 ? 18 : 10, k: 0.5, heave: false });
      if (i % 2 === 0) { g.audio.tone(i ? 1500 : 70, i ? 0.06 : 0.4, 'square', 0.2, i ? -1200 : -24); g.audio.tone(240, 0.6, 'sawtooth', 0.1, 260); g.vfx.flash(b.x, y + 3, b.z, F.hue, 6, 0.3, 20); g.shake(0.5); }
      return;
    }
    lane(g, F, b.x, y, b.z, k.yaw, 1, k.l, k.w, { secs: 0.3, k: 0.42, tear: false });
    const [x, z] = LINE(c, k.yaw, RUN.far);
    later(g, RUN.to - c.s, () => { scatter(g, x, y + 1.2, z, [F.hi, F.hue, L.hue], 16, 5, 0.14, 0.8, 3, 4); g.vfx.ring(x, y + 1.2, z, { axis: 'cam', color: F.hue, r0: 0.3, r1: 1.4, life: 0.3, thick: 0.3 }); });
    if (i !== 4) return;
    g.vfx.ring(b.x, y + 0.3, b.z, { color: L.hi, r0: 1, r1: 15, life: 0.5, thick: 0.3 });
    g.vfx.flash(b.x, y + 4, b.z, L.hue, 9, 0.5, 26);
    for (const [hz, secs] of [[58, 0.9], [87, 0.8], [116, 0.7]]) g.audio.tone(hz, secs, 'sawtooth', 0.13, -hz * 0.4);
    [523, 659, 784, 1047].forEach((hz, n) => later(g, 0.3 + n * 0.02, () => g.audio.tone(hz, 0.7, 'triangle', 0.08, 0)));
    g.shake(1);
  },
};
