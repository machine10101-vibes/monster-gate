import { Group } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { CRANE_U as U, cranewyrmForm } from '../cranewyrmForm.js';
import { PAPER_LOOK as L } from '../inkPaint.js';
import { boom, gather, lane, scatter } from '../looks.js';

/**
 * Thousandfold's signature attack, A Thousand Cranes (src/data/bossSpecials.js). It opens everything it has and lets them go: three lines of them over the floor one
 * way, wing to wing, and three more across those.
 *
 * How it goes itself is with the rest of it (src/entities/grand/cranewyrm.js); here are they, `stage`, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { cos, exp, max, PI, sin } = Math;
/** To a line, and how long one is on its way from the one end of it to the other. */
const FLOCK = 8;
const OVER = 0.34;

let hung = null;
const crane = () => {
  const g = new Group();
  const { joint } = (hung ||= hangForm(cranewyrmForm(), U));
  const b = joint(g, [0, 0, 0], 'small');
  for (const side of ['L', 'R']) joint(b, [side === 'L' ? 0.6 : -0.6, 1, 0], `smallWing${side}`);
  return g;
};

export function stage(put, s, c) {
  for (const { mark: k, i } of c.marks) {
    const u0 = (s - k.at + 0.06) / OVER;
    if (u0 < -0.1 || u0 > 2.2) continue;
    for (let n = 0; n < FLOCK; n++) {
      // They come in low over the near end of it in a string, and go up off the far end.
      const u = u0 - n * 0.1;
      if (u < 0 || u > 1.34) continue;
      const d = (u < 0.84 ? u : 0.84 + 0.16 * (1 - exp((0.84 - u) / 0.16))) * (k.l + 0.5) - 0.5;
      const e = ((n % 3) - 1) * 0.62;
      const off = max(0, u - 0.9);
      const [x, z] = [k.x + sin(k.yaw) * d + cos(k.yaw) * e, k.z + cos(k.yaw) * d - sin(k.yaw) * e];
      const o = put(`c${i}x${n}`, crane, x, c.y + 0.7 + 0.24 * sin(n * 2 + s * 14) + off * 14 + 1.6 * ramp(0.16, 0, u), z, { ry: k.yaw, rx: -off * 2, rz: 0.24 * sin(n * 1.7 + s * 10), s: 2.1 * ramp(0, 0.08, u) * (1 - ramp(1.14, 1.34, u)) });
      const body = o?.children[0];
      if (body) body.children.filter((q) => /^smallWing/.test(q.name)).forEach((q, j) => { q.rotation.z = (j ? -1 : 1) * (0.25 + 0.75 * sin(s * 34 + n * 1.3)); });
    }
  }
}

/** It is lifted off its feet by them, a little, each time. */
export const body = ({ k, root }) => { root.y += k([-0.1, 0], [0.2, 0.16, 'out'], [0.5, 0], [0.8, 0.2, 'out'], [1.1, 0]); };

export const show = {
  color: 0xfff0c8, flare: [0.34, 0.3, 0.2], plate: 8,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, L, { x: m.x, y: c.y + 3.4, z: m.z }, { rate: 70, r: 6, size: 0.17, key: 'called' });
      for (const { R } of monsterEvents(m, 'stirs', 30)) { const k = c.marks[(R() * c.marks.length) | 0].mark; const d = R() * k.l; g.fx.emit(k.x + sin(k.yaw) * d, c.y + 0.1, k.z + cos(k.yaw) * d, sin(k.yaw) * 3, 0.5, cos(k.yaw) * 3, L.chips[(R() * 4) | 0], 0.12, 0.6, 0.6); }
      return;
    }
    if (c.s < 1.1) for (const { R } of monsterEvents(m, 'leaves', 70)) { const a = R() * PI * 2; g.fx.emit(m.x + sin(a) * 2, c.y + 2 + R() * 3, m.z + cos(a) * 2, sin(a) * 5, 2, cos(a) * 5, L.chips[(R() * 4) | 0], 0.16, 1, 2); }
  },
  land(c, k, i) {
    const { g, y } = c;
    lane(g, L, k.x, y, k.z, k.yaw, 0, k.l, k.w, { secs: OVER, k: 0.5, tear: i % 3 === 1, step: 3 });
    // Two notes for every line of them, up the scale; the last is the one it cannot reach.
    const hz = 523 * 2 ** ([0, 2, 4, 7, 9, 11][i] / 12);
    g.audio.tone(hz, 0.5, 'triangle', 0.14, 0);
    g.audio.tone(hz * 2, 0.16, 'sawtooth', 0.04, -hz);
    g.audio.tone(96, 0.2, 'square', 0.08, -30);
    g.shake(0.2);
    if (i === 5) {
      const { b } = c;
      boom(g, L, b.ax, y, b.az, 3, { k: 0.8, crack: false, light: 6 });
      for (let n = 0; n < 8; n++) scatter(g, b.ax + sin(n * 0.785) * 4, y + 1, b.az + cos(n * 0.785) * 4, L.chips, 6, 3, 0.17, 1.6, 1.4, 4);
    }
  },
};
