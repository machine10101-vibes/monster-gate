import { Group } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { lerp, ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { DONE, MOVES, buildCranewyrm, goes, goesDown } from '../cranewyrm.js';
import { CRANE_U as U, cranewyrmForm } from '../cranewyrmForm.js';
import { carvedBody } from '../fighterBody.js';
import { INK_LOOK, PAPER_LOOK as L } from '../inkPaint.js';
import { boom, edge, gather, hoop, lane, later, scatter, thud, tone } from '../looks.js';
import { stage as cranes } from '../specials/cranewyrm.js';
import { withStage } from '../specialStage.js';

/**
 * Thousandfold (src/data/midCasBosses.js), who was folded, a letter at a time, by somebody a long way from home who was waiting for an answer. They got as far as nine hundred and
 * ninety-nine. It would like to go and find them; and it thinks that it would only need one more.
 */
const KIT = GRAND_KITS.cranewyrm.kit;
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const SIZE = 1.9;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(cranewyrmForm(), U)).joint(g, [0, 0, 0], id); return g; };
const [letter, dart] = ['letter', 'dart'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const swish = (g, hz = 900, secs = 0.3) => { tone(g, hz, secs, 'sawtooth', 0.045, -hz * 0.6); tone(g, hz * 1.7, secs * 0.6, 'triangle', 0.04, -hz * 0.5); };

/** What it breathes: letters, one after another down each of the three lanes, turning over as they go. */
const EACH = 7;
const puffAt = (k) => -0.01 + (k % EACH) * 0.045;
/** The sharp ones come from up over its head, each to its own mark, and stand in the floor there. */
const FALLS = 0.34;

const moves = {
  wingfold: {
    strike(m, { g, s, x, y, z, yaw, shake }) {
      boom(g, L, x, y, z, s.r, { k: 1.2, crack: false });
      for (const e of [-1, 1]) edge(g, L, x, y + 1.6, z, yaw + e * 0.7, s.r, { sweep: 2.4, thick: 1.8, life: 0.26 });
      for (let k = 0; k < 12; k++) later(g, 0.02 + (k % 3) * 0.03, () => { const a = yaw + (k + 0.5) * (TAU / 12); scatter(g, x + sin(a) * s.r * 0.7, y + 0.8, z + cos(a) * s.r * 0.7, L.chips, 7, 4, 0.16, 1.3, 2, 3); });
      swish(g, 700, 0.4);
      thud(g, 58, 260, 0.24);
      shake(0.6);
    },
  },
  whitebreath: {
    stage(put, s, { m }) {
      if (s < -0.02 || s > 1) return;
      const w = from(m);
      KIT.lines('whitebreath', w.yaw).forEach((yaw, i) => {
        for (let k = 0; k < EACH; k++) {
          const u = (s - puffAt(k)) / 0.34;
          if (u < 0 || u > 1.7) continue;
          const d = lerp(2.6, 13.2, 1 - (1 - min(1, u)) ** 1.6) - k * 0.9 * min(1, u);
          const e = ((k * 0.37 + i * 0.21) % 1 - 0.5) * 2.2 * min(1, u);
          const [x, z] = [w.x + sin(yaw) * d + cos(yaw) * e, w.z + cos(yaw) * d - sin(yaw) * e];
          const still = max(0, 1 - u * 0.9);
          const y = m.game.world.heightAt(x, z) + max(lerp(2.4, 0.2, min(1, u * 1.1)), 0.2 + 0.6 * min(1, still * 3)) + 0.3 * sin(u * 9 + k) * max(0, 1 - u);
          put(`l${i}${k}`, letter, x, y, z, { ry: yaw + k * 2 + still * 3, rx: still * (9 + k), rz: still * 4, s: 1.7 * min(1, 0.4 + u * 2) * (1 - ramp(1.35, 1.7, u)) });
        }
      });
    },
    live(m, i) { if (i.at < 0) gather(m, L, i.head(), { rate: 46, r: 3.4, size: 0.15 }); else if (i.at < 0.5) for (const { R } of monsterEvents(m, 'breath', 90)) { const h = i.head(); const a = m.yaw + (R() - 0.5) * 1.3; m.game.fx.emit(h.x + sin(a) * 1.4, h.y - 0.3, h.z + cos(a) * 1.4, sin(a) * 16, -2 * R(), cos(a) * 16, L.chips[(R() * 3) | 0], 0.16, 0.7, 1); } },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, k) => later(g, k * 0.02, () => lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.16, k: 0.5, tear: false, step: 2.2 })));
      swish(g, 1100, 0.7);
      sfx(180, 0.7, 'sawtooth', 0.1, 80);
      shake(0.45);
    },
  },
  papercrash: {
    live(m, i) { if (i.at > -0.2 && i.at < 0.5) for (const { R } of monsterEvents(m, 'slip', 70)) { const q = i.point(-1 + R() * 2, 1, (R() - 0.5) * 2); m.game.fx.emit(q.x, q.y, q.z, -sin(m.yaw) * 4, R(), -cos(m.yaw) * 4, L.chips[(R() * 4) | 0], 0.14, 0.7, 1); } },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.34, k: 0.7, tear: true });
      swish(g, 1400, 0.6);
      sfx(90, 0.5, 'sawtooth', 0.16, 130);
      later(g, 0.5, () => thud(g, 52, 200, 0.2));
      shake(0.7);
    },
  },
  confetti: {
    stage(put, s, { m }) {
      if (s < -FALLS || s > 0.95) return;
      const w = from(m);
      KIT.spots('confetti', w.x, w.z, w.yaw).forEach((q, i) => [0, 1, 2].forEach((j) => {
        const at = -0.02 + j * 0.035;
        const u = min(1, (s - at + FALLS) / FALLS);
        if (u < 0) return;
        const a = i * 1.7 + (j * TAU) / 3;
        const [x, z] = [q.x + sin(a) * (j ? 1.1 : 0.2), q.z + cos(a) * (j ? 1.1 : 0.2)];
        const gone = ramp(0.6, 0.92, s);
        put(`d${i}${j}`, dart, x, m.game.world.heightAt(x, z) - 0.3 + 11 * (1 - u) + 0.05 * sin(s * 50) * (u < 1 ? 0 : max(0, 1 - (s - at) * 6)), z, { ry: a, rx: 0.14 * sin(a), rz: 0.14 * cos(a), s: 1.9 * (1 - gone) });
      }));
    },
    live(m, i) { if (i.at < -0.1) for (const { R } of monsterEvents(m, 'bits', 40)) { const a = R() * TAU; const r = 2 + R() * 8; m.game.fx.emit(m.x + sin(a) * r, m.y + 6 + R() * 2, m.z + cos(a) * r, 0, -2, 0, L.chips[(R() * 4) | 0], 0.13, 1.1, 1.2); } },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.014 * i, () => { boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i < 2 ? 4 : 0 }); sfx(900 + 70 * i, 0.12, 'triangle', 0.08, -500); }));
      thud(g, 64, 320, 0.18);
      shake(0.5);
    },
  },
  tailcrease: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.18, n: 16, k: 0.9 });
      for (let k = 0; k < 9; k++) later(g, k * 0.05, () => {
        const a = yaw + PI + 0.9 + k * 0.72;
        edge(g, L, x, y + 0.7, z, a, s.r - 0.6, { sweep: 1.5, thick: 2.4, life: 0.2 });
        edge(g, INK_LOOK, x, y + 0.9, z, a, s.r - 1, { sweep: 1.2, thick: 0.6, life: 0.22 });
        scatter(g, x + sin(a) * 9, y + 0.5, z + cos(a) * 9, L.chips, 6, 4, 0.16, 1, 3, 3);
      });
      swish(g, 620, 0.7);
      sfx(70, 0.6, 'square', 0.16, -20);
      shake(0.65);
    },
  },
};

export default makeGrand('cranewyrm', {
  look: L,
  height: 3.2,
  rageText: 'ONE MORE',
  build: buildCranewyrm,
  body: withStage(carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: goesDown, gone: DONE.gone }), cranes),
  head: { fwd: 1.7, up: 2.4 },
  tones: { wingfold: [320, 0.9, 'triangle'], whitebreath: [240, 1, 'triangle'], papercrash: [420, 0.9, 'sawtooth'], confetti: [640, 1, 'triangle'], tailcrease: [280, 1, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    const g = m.game;
    // It sheds, a scrap at a time; and it rustles.
    for (const { R } of monsterEvents(m, 'scraps', i.enraged ? 9 : 2.5)) { const q = i.point((R() - 0.5) * 2, 1.2 + R(), (R() - 0.5) * 1.4); g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.8, 0.2, (R() - 0.5) * 0.8, L.chips[(R() * 4) | 0], 0.1 + 0.06 * R(), 1.6, 1.1); }
    if (!i.wind && !i.hit) for (const { R } of monsterEvents(m, 'rustles', 0.6)) tone(g, 1500 + 600 * R(), 0.16, 'triangle', 0.018, -700);
    if (m.habit === 'folds' && cos(m.t) > 0.9) for (const _ of monsterEvents(m, 'hopes', 2)) tone(g, 784, 0.5, 'sine', 0.03, 0);
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
