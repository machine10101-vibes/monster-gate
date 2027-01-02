import { Group, MeshBasicMaterial } from 'three';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { LIME_LOOK, MAGENTA_LOOK, MOON_LOOK as L, TEAL_LOOK } from '../gildPaint.js';
import { chime, gather, later, scatter, thud } from '../looks.js';
import { LONG, SEER_U as U, pennyseerForm } from '../pennyseerForm.js';

/**
 * The Penny Seer's signature attack, Past, Present and Future (src/data/bossSpecials.js). Three cards, each as long as the hall is wide, come down across the floor
 * with their backs up, one beyond the other; and she turns them up from the near one to the far one. They turn over hard.
 *
 * What she does with her hands is with the rest of her (src/entities/grand/pennyseer.js); here are the cards, `stage`, what they do to her, `body`, and `show` as SHOWS in src/entities/bossSpecialFx.js.
 */
const { PI, sin, cos } = Math;
const CARDS = [['past', L], ['present', MAGENTA_LOOK], ['future', LIME_LOOK]];
/** When each is laid, when they go, and how long it takes one to turn. */
export const LAYS = { at: [-0.95, -0.7, -0.45], secs: 0.34, turn: 0.3, go: [1.95, 2.3] };

let hung = null;
const card = (id) => () => { const g = new Group(); (hung ||= hangForm(pennyseerForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
/** The middle of a card, by its mark: a line across the hall from the one end of it. */
const middle = (k) => [k.x + sin(k.yaw) * k.l * 0.5, k.z + cos(k.yaw) * k.l * 0.5];

export function stage(put, s, c) {
  if (s > LAYS.go[1]) return;
  c.marks.forEach(({ mark: k, i }) => {
    const down = ramp(LAYS.at[i], LAYS.at[i] + LAYS.secs, s);
    if (!(down > 0)) return;
    const [x, z] = middle(k);
    const size = (k.l - 0.4) / (2 * LONG.long * U);
    const over = ramp(k.at - LAYS.turn, k.at, s) ** 1.6;
    const gone = ramp(...LAYS.go, s);
    // Its back is up till then. It goes up on its long edge, and over, away from her.
    const high = LONG.wide * U * size * sin(PI * over) * 1.06;
    put(CARDS[i][0], card(CARDS[i][0]), x, c.y + 0.07 + 5 * (1 - down) ** 2 + high - 0.3 * gone, z, { ry: c.b.yaw + 0.5 * (1 - down), rx: PI + PI * over, sx: size * (1 - gone), sy: size * 0.6, sz: size * (1 - gone) });
  });
}

/** As each of them comes down the whole cabinet jumps. For BODY in src/entities/bossSpecialPoses.js. */
export const body = ({ k, root }) => { for (const at of [0.15, 0.75, 1.35]) root.y += k([at - 0.02, 0], [at + 0.07, 0.14, 'out'], [at + 0.16, 0, 'in']); };

export const show = {
  color: 0xb8d8ff, flare: [0.2, 0.3, 0.5], plate: 7,
  tick(c) {
    const { g, m } = c;
    if (c.phase === 'wind') {
      gather(m, TEAL_LOOK, { x: m.x, y: c.y + 2.6, z: m.z }, { rate: 34, r: 3.4, size: 0.12, key: 'asks' });
      LAYS.at.forEach((at, i) => { if (c.s < at + LAYS.secs || (c.laid ||= [])[i]) return; c.laid[i] = true; const k = c.marks[i]?.mark; if (!k) return; const [x, z] = middle(k); for (let n = -2; n <= 2; n++) g.fx.dust(x + sin(k.yaw) * n * 3.4, c.y, z + cos(k.yaw) * n * 3.4, 3, 1.4, 0x8a7c70); thud(g, 90, 420, 0.1); });
      return;
    }
    // Once it is up there is light over it.
    c.marks.forEach(({ mark: k, i }) => {
      if (c.s < k.at || c.s > 1.9) return;
      for (const { R } of monsterEvents(m, `shines${i}`, 22)) { const d = R() * k.l; const e = (R() - 0.5) * k.w; g.fx.emit(k.x + sin(k.yaw) * d + cos(k.yaw) * e, c.y + 0.3, k.z + cos(k.yaw) * d - sin(k.yaw) * e, 0, 1.6 + R(), 0, R() < 0.5 ? CARDS[i][1].hue : CARDS[i][1].hi, 0.1, 0.8, -0.3); }
    });
  },
  land(c, k, i) {
    const { g, y } = c;
    const C = CARDS[i][1];
    const [x, z] = middle(k);
    const [dx, dz] = [sin(k.yaw), cos(k.yaw)];
    // It comes down flat, and the air goes out from under both the long edges of it.
    for (const e of [-1, 1]) {
      const [ex, ez] = [dz * e * k.w * 0.46, -dx * e * k.w * 0.46];
      g.vfx.streak({ x: k.x + ex, y: y + 0.3, z: k.z + ez }, { x: k.x + dx * k.l + ex, y: y + 0.3, z: k.z + dz * k.l + ez }, { color: C.hi, width: 0.3, life: 0.34 });
      for (let n = 0; n < 7; n++) g.fx.dust(k.x + dx * (1.4 + n * 2.5) + ex, y, k.z + dz * (1.4 + n * 2.5) + ez, 3, 2.4, 0x8a7c70);
    }
    for (let n = 0; n < 7; n++) later(g, 0.02 * Math.abs(n - 3), () => {
      const d = (n - 3) * 2.5;
      g.vfx.prism(x + dx * d, y + 0.1, z + dz * d, { color: C.hue, core: C.hi, w: 0.5, h: 2.6 - 0.3 * Math.abs(n - 3), rise: 0.06, hold: 0.12, fall: 0.36, taper: 0.3, alpha: 0.7 });
      scatter(g, x + dx * d, y + 0.5, z + dz * d, [C.hi, C.hue], 5, 2.6, 0.11, 0.8, 3, 3);
    });
    g.vfx.flash(x, y + 2, z, C.hue, 7, 0.3, 16);
    thud(g, 52, 260, 0.26);
    chime(g, [392, 523, 784][i], 0.12, 4);
    g.shake(0.6);
  },
};
