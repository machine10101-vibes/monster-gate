import { Group, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { INK_LOOK as L, PAPER_LOOK, PENCIL_LOOK, RED_LOOK } from '../inkPaint.js';
import { boom, edge, gather, hoop, lane, later, scatter, thud, tone } from '../looks.js';
import { stage as theEnd } from '../specials/unfinished.js';
import { withStage } from '../specialStage.js';
import { DONE, MOVES, buildUnfinished, goesDown, nibOf } from '../unfinished.js';
import { AUTHOR_U as U, SCRAWL, unfinishedForm } from '../unfinishedForm.js';

/**
 * The Unfinished Author (src/data/midCasBosses.js), who said that it would be soon, and went in to see to it. They have got as far as the sentence with you in it, and are not
 * happy with it.
 */
const KIT = GRAND_KITS.unfinished.kit;
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const LONG = SCRAWL * U;

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(unfinishedForm(), U)).joint(g, [0, 0, 0], id); return g; };
const [ball, leaf, stroke] = ['ball', 'leaf', 'stroke'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);
const scratch = (g, secs = 0.24, hz = 1700) => { tone(g, hz, secs, 'sawtooth', 0.06, -hz * 0.7); tone(g, hz * 0.5, secs, 'sawtooth', 0.04, -hz * 0.3); };
const _n = new Vector3();
/** A stroke of ink on the floor of the hall, from `d0` to `d1` along `yaw` from (x, z), `k` of it there yet. */
const inked = (put, m, key, x, z, yaw, d0, d1, k, wide, dries) => {
  if (k < 0.02 || dries >= 1) return;
  const d = (d0 + (d0 + (d1 - d0) * k)) / 2;
  const [px, pz] = [x + sin(yaw) * d, z + cos(yaw) * d];
  put(key, stroke, px, floorAt(m, px, pz) + 0.05, pz, { ry: yaw - PI / 2, sx: ((d1 - d0) * k) / LONG, sy: 1 - 0.7 * dries, sz: wide * (1 - dries) });
};
const FALLS = 0.4;
const wiped = 0.62;

const moves = {
  // Twice, so there is no mistaking it.
  underline: {
    stage(put, s, { m }) {
      const w = from(m);
      const [cx, cz] = [w.x + sin(w.yaw) * 5.4, w.z + cos(w.yaw) * 5.4];
      const side = w.yaw + PI / 2;
      const off = (d) => [cx + sin(w.yaw) * d, cz + cos(w.yaw) * d];
      const dries = ramp(0.8, 1.2, s);
      const [[ax, az], [bx, bz]] = [off(0.7), off(-0.7)];
      inked(put, m, 'u0', ax, az, side + PI, -3.9, 3.9, ramp(-0.05, 0.12, s), 1.5, dries);
      inked(put, m, 'u1', bx, bz, side, -3.5, 3.5, ramp(0.22, 0.38, s), 1, dries);
    },
    live(m, i) { if (i.at < -0.1) gather(m, L, nibOf(m, _n), { rate: 26, r: 1.8, size: 0.09 }); },
    strike(m, { g, s, marks: [q], yaw, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, crack: false });
      for (let k = -2; k <= 2; k++) later(g, 0.03 * (2 - k), () => scatter(g, q.x + cos(yaw) * k * 1.6, q.y + 0.3, q.z - sin(yaw) * k * 1.6, L.chips, 8, 4.4, 0.13, 0.9, 7, 4));
      later(g, 0.22, () => { boom(g, L, q.x, q.y, q.z, s.r * 0.7, { k: 0.5, crack: false, light: 0 }); scratch(g, 0.2, 1500); });
      scratch(g, 0.26);
      thud(g, 70, 240, 0.2);
      shake(0.55);
    },
  },
  quillthrust: {
    live(m, i) { if (i.at < -0.1) gather(m, L, nibOf(m, _n), { rate: 30, r: 1.6, size: 0.09 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.14, k: 0.9, tear: true });
      for (let d = 3; d < s.l; d += 2.2) later(g, d * 0.008, () => scatter(g, x + sin(yaw) * d, y + 1.4, z + cos(yaw) * d, L.chips, 6, 3.4, 0.14, 0.9, 6, 2));
      edge(g, L, x + sin(yaw) * 3, y + 2, z + cos(yaw) * 3, yaw, 3.4);
      scratch(g, 0.18, 2300);
      sfx(120, 0.5, 'sawtooth', 0.16, -60);
      shake(0.6);
    },
  },
  strikeout: {
    stage(put, s, { m }) {
      const w = from(m);
      KIT.lines('strikeout', w.yaw).forEach((yaw, i) => inked(put, m, `o${i}`, w.x, w.z, yaw, 2, 13, ramp(-0.02 + 0.03 * i, 0.12 + 0.03 * i, s), 1.3, ramp(0.7, 1.1, s)));
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      lines.forEach((a, k) => later(g, k * 0.03, () => { lane(g, k % 2 ? RED_LOOK : L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.14, k: 0.6, tear: false }); scatter(g, x + sin(a) * 8, y + 0.5, z + cos(a) * 8, L.chips, 10, 5, 0.15, 1, 6, 4); }));
      edge(g, L, x, y + 1.8, z, yaw, 5.4, { sweep: 2.6, thick: 1.6, life: 0.24 });
      scratch(g, 0.3, 2000);
      sfx(150, 0.4, 'sawtooth', 0.13, -80);
      shake(0.5);
    },
  },
  crumple: {
    stage(put, s, { m }) {
      if (s < -FALLS || s > 1.3) return;
      const w = from(m);
      KIT.spots('crumple', w.x, w.z, w.yaw).forEach((q, i) => {
        const y = floorAt(m, q.x, q.z);
        const t = s + 0.012 * (i % 4);
        const u = clamp01((t + FALLS) / FALLS);
        // It comes down, and bounces, and rolls a little way, and is still no good.
        const after = max(0, t);
        const hop = after < 0.4 ? 1.1 * sin((after / 0.4) * PI) * (1 - after) : 0;
        const d = 0.5 * min(1, after * 2);
        put(`b${i}`, ball, q.x + sin(i * 2.1) * d, y + 0.9 + 12 * (1 - u * u) + hop, q.z + cos(i * 2.1) * d, { ry: i, rx: s * 7 + i, rz: after * 3, s: 3.4 * (1 - ramp(1, 1.3, s)) });
      });
    },
    live(m, i) { if (i.at < -0.2) for (const { R } of monsterEvents(m, 'jots', 14)) { tone(m.game, 1400 + 1200 * R(), 0.06, 'sawtooth', 0.025, -600); const p = nibOf(m, _n); m.game.fx.emit(p.x, p.y, p.z, (R() - 0.5) * 3, 1, (R() - 0.5) * 3, L.chips[(R() * 3) | 0], 0.1, 0.7, 5); } },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.012 * i, () => { boom(g, PAPER_LOOK, q.x, q.y, q.z, q.r, { k: 0.8, light: i < 2 ? 3 : 0 }); sfx(260 - 12 * i, 0.16, 'sawtooth', 0.08, -140); }));
      thud(g, 60, 260, 0.2);
      shake(0.55);
    },
  },
  blankpage: {
    stage(put, s, { m }) {
      // What was on it, going round after the feather of it.
      if (s < -0.1 || s > 1) return;
      const w = from(m);
      for (let i = 0; i < 12; i++) { const a = w.yaw - s * 7 + (i / 12) * TAU; const r = 6.4 + 4 * ((i * 0.37) % 1) + 2 * s; const [x, z] = [w.x + sin(a) * r, w.z + cos(a) * r]; put(`l${i}`, leaf, x, floorAt(m, x, z) + 0.7 + 1.4 * s + 0.4 * sin(s * 9 + i), z, { ry: a, rx: s * 8 + i, rz: 0.4 * sin(i), s: 1.9 * ramp(-0.1, 0.05, s) * (1 - ramp(wiped, 1, s)) }); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // From the outside in.
      hoop(g, PAPER_LOOK, x, y, z, s.r0, s.r, { secs: 0.2, n: 18, k: 0.8 });
      for (let k = 0; k < 3; k++) later(g, 0.05 * k, () => g.vfx.ring(x, y + 0.14, z, { color: k % 2 ? 0xfff2d0 : 0xb8c8f0, r0: s.r, r1: s.r0 + 0.4, life: 0.4, thick: 0.3 }));
      for (let k = 0; k < 8; k++) later(g, k * 0.06, () => { const a = yaw - 0.4 - k * 0.8; edge(g, PAPER_LOOK, x, y + 0.5, z, a, s.r - 1.6, { sweep: 1.4, thick: 2.6, life: 0.22 }); scatter(g, x + sin(a) * 8, y + 0.4, z + cos(a) * 8, PENCIL_LOOK.chips, 7, 4, 0.14, 0.9, 3, 3); });
      sfx(420, 0.8, 'sawtooth', 0.07, 300);
      sfx(90, 0.6, 'square', 0.13, -30);
      shake(0.55);
    },
  },
};
const clamp01 = (v) => max(0, min(1, v));

const body = withStage(fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...O, stage: moves[k].stage }])), dies: goesDown, gone: DONE.gone }), theEnd);
const turned = { ...body, pose: (p, info, m) => ({ ...body.pose(p, info, m), spin: m.author?.spin || 0 }) };

export default makeGrand('unfinished', {
  look: L,
  height: 5,
  rageText: 'IT WAS GOING TO BE SO GOOD',
  build: buildUnfinished,
  body: turned,
  head: { fwd: 0.5, up: 1.95 },
  tones: { underline: [330, 0.8, 'triangle'], quillthrust: [520, 0.7, 'sawtooth'], strikeout: [440, 0.8, 'sawtooth'], crumple: [260, 1.1, 'triangle'], blankpage: [196, 1, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    const g = m.game;
    // The drawn side will not stay quite where it is put.
    for (const { R } of monsterEvents(m, 'rubs', i.enraged ? 9 : 2.4)) { const q = i.point(-0.4 - 0.5 * R(), 0.3 + 1.3 * R(), (R() - 0.5) * 0.8); g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.4, 0.2, (R() - 0.5) * 0.4, PENCIL_LOOK.chips[(R() * 2) | 0], 0.06, 1.2, 0.5); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
