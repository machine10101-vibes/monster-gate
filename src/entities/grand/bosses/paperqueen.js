import { Group } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { PAPER_LOOK as P } from '../inkPaint.js';
import { LOOKS, boom, edge, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildPaperqueen, laidDown } from '../paperqueen.js';
import { QUEEN_U as U, chessmen } from '../paperqueenForm.js';
import { stage } from '../specials/paperqueen.js';
import { withStage } from '../specialStage.js';

/**
 * Vellora, the Paper Queen (src/data/midCasBosses.js). She was cut out to win, and it has been her move for a very long time.
 */
const KIT = GRAND_KITS.paperqueen.kit;
const S = GRAND_BOSSES.paperqueen.scale;
const { cos, max, PI, sin } = Math;
const TAU = PI * 2;
const L = { ...LOOKS.silver, hi: 0xfff8e4, hue: 0xe0dcd0, deep: 0x8a8890, chips: [0xe0dcd0, 0x14141e, 0xc8a048], dust: 0xb0a898, mark: 0 };
const GOLD = { ...LOOKS.brass, chips: L.chips, dust: L.dust };
const MEN = [0xe8e4d8, 0x14141e, 0xc8a048];

let hung = null;
const piece = (id) => () => { const g = new Group(); g.userData.rises = true; (hung ||= hangForm(chessmen(), U)).joint(g, [0, 0, 0], id); return g; };
const [PAWNS, KNIGHTS] = ['pawn', 'knight'].map((k) => [0, 1].map((b) => piece(`${k}${b}`)));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);
/** How a piece comes down on its square at `s` = 0: how high it still is, and, once it has landed, how it is taken off. */
const set = (s, { from: a, high, stays = 0.9 }) => { const k = ramp(a, 0, s); return s < a ? null : { y: s < 0 ? high * (1 - k * k) : 0.5 * max(0, sin(s * 14)) * Math.exp(-s * 9), s: (s < 0 ? ramp(a, a * 0.7, s) : 1) * (1 - ramp(stays, stays + 0.3, s)), rock: s < 0 ? 0 : 0.16 * sin(s * 21) * Math.exp(-s * 6) }; };

const moves = {
  // As the king goes: one square, and she takes it.
  sceptre: {
    live(m, i) { if (i.at < -0.1) gather(m, GOLD, i.point(0, 2.9), { rate: 24, r: 1.8 }); },
    strike(m, { g, marks: [q], yaw, point, sfx, shake }) {
      const at = point(0.9, 1.5);
      edge(g, GOLD, at.x, at.y, at.z, yaw, 2.8, { sweep: 1, thick: 1 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: 3 });
      // It has left a square, where it came down.
      for (let i = 0; i < 4; i++) { const a = yaw + PI / 4 + (i * PI) / 2; g.vfx.crack(q.x + sin(a) * 1.6, q.z + cos(a) * 1.6, 1.5, { life: 3 }); }
      scatter(g, q.x, q.y + 0.4, q.z, MEN, 18, 6, 0.14, 1, 8, 5);
      thud(g, 52, 160, 0.26);
      sfx(880, 0.4, 'triangle', 0.08, -60);
      shake(0.65);
    },
  },
  // As the rook: and nothing is in the way of a rook.
  rookslide: {
    live(m, i) {
      if (i.at < -0.2) gather(m, L, i.point(0.5, 1.4), { rate: 20, r: 2 });
      else if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'slides', 80)) { const e = R() < 0.5 ? -1 : 1; const q = i.point(-0.2 - 0.4 * R(), 0.1, e * (0.5 + 0.1 * R())); m.game.fx.emit(q.x, q.y, q.z, e * cos(m.yaw) * 2, 1.2 * R(), -e * sin(m.yaw) * 2, [L.dust, MEN[2], L.hi][(R() * 3) | 0], 0.1, 0.5, 3); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.46, k: 0.6, streak: true });
      sfx(110, 0.7, 'sawtooth', 0.12, 60);
      later(g, 0.54, () => { const [px, pz] = [x + sin(yaw) * 13, z + cos(yaw) * 13]; boom(g, GOLD, px, y, pz, 1.9, { k: 0.7, light: 2 }); thud(g, 60, 200, 0.2); });
      shake(0.5);
    },
  },
  // As the bishop; and it is the other one who does it.
  bishopcut: {
    live(m, i) { if (i.at < -0.1) gather(m, { ...GOLD, deep: 0x14141e }, i.point(0, 1.5), { rate: 26, r: 2.6 }); },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, i) => later(g, 0.025 * i, () => { lane(g, i % 2 ? L : GOLD, x, y, z, a, 1.2, s.l, s.w, { secs: 0.18, k: 0.5 }); sfx(660 + 110 * i, 0.2, 'triangle', 0.07, 0); }));
      for (let k = 0; k < 3; k++) later(g, 0.12 * k, () => edge(g, k % 2 ? L : GOLD, x, y + 1.9, z, yaw + k * 2.1, 3, { sweep: 2.6, thick: 0.7 }));
      scatter(g, x, y + 1.4, z, MEN, 18, 7, 0.12, 0.9, 6, 3);
      thud(g, 70, 210, 0.18);
      shake(0.5);
    },
  },
  // As the knight: two, and one; and there are four places that could be, so she takes them all.
  knightfork: {
    stage(put, s, { m }) {
      const w = from(m);
      KIT.spots('knightfork', w.x, w.z, w.yaw).forEach((q, i) => {
        const o = set(s - 0.01 * i, { from: -0.5, high: 11 });
        if (o && o.s > 0) put(`n${i}`, KNIGHTS[i % 2], q.x, floorAt(m, q.x, q.z) + o.y, q.z, { ry: Math.atan2(w.x - q.x, w.z - q.z) + (i % 2 ? 0.3 : -0.3), rx: o.rock, s: S * 1.9 * o.s });
      });
    },
    live(m, i) { if (i.at < -0.3) rise(m, GOLD, i.point(0, 0.2), { rate: 20, r: 2, up: 1.6 }); },
    strike(m, { g, x, y, z, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.01 * i, () => { boom(g, i % 2 ? GOLD : L, q.x, q.y, q.z, q.r, { k: 0.9, light: i ? 0 : 3 }); scatter(g, q.x, q.y + 0.5, q.z, MEN, 8, 4, 0.12, 0.8, 8, 5); sfx(150 - 12 * i, 0.2, 'square', 0.1, -50); }));
      g.vfx.ring(x, y + 0.15, z, { color: GOLD.hi, r0: 0.6, r1: 2.6, life: 0.3, thick: 0.2 });
      [523, 659, 440].forEach((f, i) => later(g, 0.1 * i, () => tone(g, f, 0.24, 'triangle', 0.07)));
      thud(g, 50, 150, 0.24);
      shake(0.65);
    },
  },
  // They come out of the air, and there are always more.
  pawnstorm: {
    stage(put, s, { m }) {
      const w = from(m);
      KIT.spots('pawnstorm', w.x, w.z, w.yaw).forEach((q, i) => {
        const o = set(s - 0.008 * i, { from: -0.62 - 0.03 * (i % 4), high: 13, stays: 0.7 + 0.06 * (i % 5) });
        if (o && o.s > 0) put(`p${i}`, PAWNS[i % 2], q.x, floorAt(m, q.x, q.z) + o.y, q.z, { ry: i, rx: o.rock, rz: o.rock * 0.6, s: S * 1.7 * o.s });
      });
    },
    live(m, i) { if (i.at < -0.1) gather(m, GOLD, i.point(0.2, 3.1), { rate: 30, r: 2.2 }); },
    strike(m, { g, x, z, yaw, marks, sfx, shake }) {
      const spots = marks.length ? marks : KIT.spots('pawnstorm', x, z, yaw).map((q) => ({ ...q, y: floorAt(m, q.x, q.z), r: KIT.skills.pawnstorm.r }));
      spots.forEach((q, i) => later(g, 0.008 * i, () => { boom(g, i % 2 ? GOLD : L, q.x, q.y, q.z, q.r || 2.2, { k: 0.7, crack: i % 2 > 0, light: i < 2 ? 2.4 : 0 }); scatter(g, q.x, q.y + 0.3, q.z, MEN, 5, 3, 0.1, 0.7, 8, 4); sfx(420 - 24 * i, 0.12, 'square', 0.05, -120); }));
      thud(g, 76, 220, 0.18);
      shake(0.5);
    },
  },
};

const body = fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...O, stage: moves[k].stage }])), dies: laidDown, gone: DONE.gone });

export default makeGrand('paperqueen', {
  look: L,
  height: 3,
  rageText: 'CHECK',
  build: buildPaperqueen,
  body: withStage(body, stage),
  head: { fwd: 0.2, up: 2 },
  tones: { sceptre: [392, 0.9, 'triangle'], rookslide: [196, 1, 'triangle'], bishopcut: [523, 1, 'triangle'], knightfork: [330, 1, 'triangle'], pawnstorm: [262, 1.2, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) { rise(m, GOLD, i.point(0, 0.3), { rate: 12, r: 1.4, up: 1.6 }); for (const { R } of monsterEvents(m, 'snips', 6)) { const a = R() * TAU; const q = i.point(0, 0.6 + R() * 1.4); m.game.fx.emit(q.x + sin(a), q.y, q.z + cos(a), 0, -0.4, 0, [P.hi, 0x14141e][(R() * 2) | 0], 0.07, 1.2, 0.3); } }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
