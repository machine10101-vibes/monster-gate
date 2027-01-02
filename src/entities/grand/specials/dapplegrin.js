import { Group, MeshBasicMaterial } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { HORSE_U as U, PONY, dapplegrinForm } from '../dapplegrinForm.js';
import { LIME_LOOK as L, MAGENTA_LOOK, SHOW, WOOD_LOOK as W } from '../gildPaint.js';
import { boom, chime, gather, lane, scatter } from '../looks.js';

/**
 * Dapplegrin's signature attack, the Roundabout (src/data/bossSpecials.js). The music changes, and he goes up off the floor and round, an eighth at a time; and as he
 * goes by it each eighth of the floor goes up, and there is a horse on it, going up and down. At the last of them they all go under again.
 *
 * How he goes round is with the rest of him (src/entities/grand/dapplegrin.js); here are the horses, `stage`, the jolt at the end of it, `body`, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { PI, sin, cos } = Math;
const TAU = PI * 2;
/** How far out they stand, how big they are, and when they go. */
export const RIDERS = { out: 8.6, size: 1.9, go: [1.75, 2.15] };
/** The waltz, a note to each eighth. */
const TUNE = [262, 392, 392, 294, 440, 440, 330, 523];

let hung = null;
const pony = () => { const g = new Group(); (hung ||= hangForm(dapplegrinForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], 'pony'); return g; };

export function stage(put, s, c) {
  if (s < 0 || s > RIDERS.go[1]) return;
  const tall = PONY.top * U * RIDERS.size;
  c.marks.forEach(({ mark: k, i }) => {
    const up = ramp(k.at - 0.03, k.at + 0.12, s) * (1 - ramp(RIDERS.go[0] + i * 0.02, RIDERS.go[1], s));
    if (!(up > 0.01)) return;
    const a = k.yaw + 0.12 * (s - k.at);
    // (It goes round the way he does, and looks the way it goes.)
    const bob = 0.42 * sin((s - k.at) * 9);
    put(`pony${i}`, pony, c.b.x + sin(a) * RIDERS.out, c.y + 0.3 - (tall + 0.6) * (1 - up) + bob * up, c.b.z + cos(a) * RIDERS.out, { ry: a + PI / 2, rx: -0.1 * cos((s - k.at) * 9), s: RIDERS.size });
  });
}

/** He comes down off it with a jolt, pole and all. For BODY in src/entities/bossSpecialPoses.js. */
export const body = ({ k, root }) => { root.y += k([1.74, 0], [1.84, 0.16, 'out'], [1.95, 0, 'in']); };

export const show = {
  color: 0xffc860, flare: [0.46, 0.3, 0.1], plate: 9,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, L, { x: m.x, y: c.y + 4, z: m.z }, { rate: 50, r: 6, size: 0.15, key: 'music' });
      // The old tune runs down, and there is a clunk.
      for (const { R } of monsterEvents(m, 'windsdown', 9)) g.audio.tone((420 + 60 * R()) * (1 - 0.3 * ramp(-1.2, -0.2, c.s)), 0.12, 'triangle', 0.06, -50);
      return;
    }
    if (c.s < 1.6) for (const { R } of monsterEvents(m, 'roundlights', 90)) {
      const a = c.b.yaw + ((c.s - 0.1) / 1.44) * TAU - R() * 0.7;
      const d = 3 + R() * 9.6;
      g.fx.emit(c.b.x + sin(a) * d, c.y + 0.3 + 3 * R(), c.b.z + cos(a) * d, cos(a) * 3, 1, -sin(a) * 3, SHOW[(R() * 4) | 0].hue, 0.1 + 0.08 * R(), 0.6, 0);
    }
  },
  land(c, k, i) {
    const { g, b, y } = c;
    const C = i % 2 ? MAGENTA_LOOK : L;
    lane(g, W, b.x, y, b.z, k.yaw, 2, k.r, 3.4, { secs: 0.1, k: 0.5, tear: true, streak: false });
    for (const e of [-0.24, 0.24]) lane(g, C, b.x, y, b.z, k.yaw + e, 5, k.r, 2.4, { secs: 0.1, k: 0.34, tear: false });
    const [x, z] = [b.x + sin(k.yaw) * RIDERS.out, b.z + cos(k.yaw) * RIDERS.out];
    g.vfx.flash(x, y + 2, z, C.hue, 5, 0.26, 12);
    g.vfx.ring(x, y + 0.14, z, { color: C.hi, r0: 0.4, r1: 3, life: 0.36, thick: 0.3 });
    g.audio.tone(TUNE[i], 0.34, 'triangle', 0.2, 0);
    g.audio.tone(TUNE[i] / 2, 0.3, 'sawtooth', 0.06, 0);
    g.audio.tone(i % 3 ? 120 : 62, 0.16, 'square', 0.12, -30);
    g.shake(0.3);
    if (i < 7) return;
    boom(g, L, b.x, y, b.z, 3, { k: 0.8, crack: false, light: 8 });
    for (let n = 0; n < 8; n++) scatter(g, b.x + sin((n / 8) * TAU) * 9, y + 2, b.z + cos((n / 8) * TAU) * 9, [L.hi, L.hue, MAGENTA_LOOK.hue], 6, 3, 0.12, 0.9, 3, 3);
    chime(g, 523, 0.1, 5);
    g.shake(0.6);
  },
};
