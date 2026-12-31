import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { WAKE_LOOK as L } from '../rimePaint.js';
import { DONE, MOVES, buildSigrunn, letsGo } from '../sigrunn.js';
import { SHAFT, SIGRUNN_U as U, sigrunnForm } from '../sigrunnForm.js';

/**
 * Sigrunn Palefrost, the Shieldmaiden: she had the door of the hall, and then the side of the ship, and now she has the way down to the jarl
 * (src/data/lowBosses.js). The spear out along the shield, and what is on the point of it goes on without it; the shield, flat; once round on her heel; the
 * spear thrown up, and four that come down; and behind the raven, at a run, with the raven before her.
 */
const KIT = GRAND_KITS.sigrunn.kit;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(sigrunnForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [shaft, ghost] = ['shaft', 'ghost'].map(piece);
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

const moves = {
  // Back past her ear, along the side of the shield; and out, till she has it by the last of it.
  longthrust: {
    stage(put, s, { m }) {
      if (s < 0 || s > 0.34) return;
      const w = from(m), l = KIT.skills.longthrust.l, k = clamp01(s / 0.26);
      const d = 4.4 + (l - 4.6) * (1 - (1 - k) ** 1.6);
      put('light', shaft, w.x + sin(w.yaw) * d, m.y + 2.1, w.z + cos(w.yaw) * d, { rx: -PI / 2, ry: w.yaw, s: 1.7, sy: 1.7 * min(1, (d - 1.4) / (SHAFT * U * 1.7)) * clamp01((0.34 - s) / 0.08) });
    },
    live(m, i) { if (i.at < -0.05) gather(m, L, i.head(0, 0.6, 1), { rate: 16, r: 1.6 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.26, k: 0.5 });
      thud(g, 90, 700, 0.16);
      later(g, 0.03, () => sfx(1500, 0.24, 'triangle', 0.09, -900));
      shake(0.36);
    },
  },
  // It goes back to her hip, and then there is nothing to be seen but raven.
  shieldbash: {
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.5, 0.6);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.85 });
      g.vfx?.ring?.(at.x + sin(yaw) * 0.6, at.y, at.z + cos(yaw) * 0.6, { axis: 'cam', color: L.hi, r0: 0.6, r1: 3.2, life: 0.3, thick: 0.2 });
      thud(g, 48, 170, 0.26);
      later(g, 0.02, () => sfx(320, 0.5, 'square', 0.07, -160));
      shake(0.56);
    },
  },
  // Once round, on her heel, and the spear at the end of her arm.
  palesweep: {
    live(m, i) { if (i.at < -0.1) gather(m, L, i.point(0, 0.5), { rate: 18, r: 3.2 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 4; k++) later(g, k * 0.09, () => { edge(g, L, x, y + 2, z, yaw + 0.5 - k * PI * 0.5, s.r, { sweep: 2, thick: 1.5, life: 0.26 }); sfx(700 - 90 * k, 0.14, 'sawtooth', 0.04, -420); });
      hoop(g, L, x, y, z, 1.4, s.r, { secs: 0.3, n: 12, k: 0.4 });
      thud(g, 62, 300, 0.18);
      shake(0.44);
    },
  },
  // Up it goes, out of sight. Four of them come down, and a while after them her own.
  spearfall: {
    stage(put, s, { m }) {
      if (s < -0.34 || s > 1.05) return;
      const w = from(m);
      KIT.spots('spearfall', w.x, w.z, w.yaw).forEach((q, j) => {
        const down = clamp01((s + 0.34) / (0.34 + j * 0.03));
        const gone = clamp01((1.05 - s - j * 0.04) / 0.22);
        const y = m.game.world.heightAt(q.x, q.z);
        put(`shaft${j}`, shaft, q.x, y - 0.35 + 11 * (1 - down) + 0.05 * sin(s * 60) * clamp01(1 - (s - 0.03) * 5) * (s > 0.03 ? 1 : 0), q.z, { ry: j * 1.3, rx: 0.12 * sin(j * 2.1), rz: 0.12 * cos(j * 1.7), s: 2.6 * gone, sy: 2.6 });
      });
    },
    live(m, i) { if (i.at < -0.95) gather(m, L, i.head(0, 1.4), { rate: 22, r: 2.2 }); },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.03, () => { boom(g, L, q.x, q.y, q.z, q.r, { k: 0.62, light: i ? 0 : 4 }); sfx(1240 - 130 * i, 0.4, 'triangle', 0.06, -500); }));
      thud(g, 54, 240, 0.22);
      shake(0.5);
    },
  },
  // All of her behind it, and it comes; and the raven comes off it, and is there first.
  shieldrush: {
    stage(put, s, { m, t }) {
      if (s < -0.1 || s > 0.62) return;
      const k = clamp01((s + 0.1) / 0.12) * clamp01((0.62 - s) / 0.14);
      const d = 1.9 + 1.7 * clamp01(s / 0.3);
      put('raven', ghost, m.x + sin(m.yaw) * d, m.y + 2.15 + 0.1 * sin(t * 9), m.z + cos(m.yaw) * d, { ry: m.yaw, rx: 1.15, s: 3 * k, sx: 3 * k * (0.86 + 0.14 * cos(s * 30)), sz: 3 * k * (0.7 + 0.9 * sin(s * 30)) });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.6, s.l, s.w, { secs: 0.5, k: 0.55 });
      thud(g, 52, 150, 0.22);
      tone(g, 480, 0.5, 'sawtooth', 0.05, 420);
      for (let k = 0; k < 4; k++) later(g, 0.05 + k * 0.12, () => { sfx(96, 0.1, 'square', 0.1, -40); shake(0.16); });
      later(g, 0.52, () => { const w = { x: m.x + sin(yaw) * 2, z: m.z + cos(yaw) * 2 }; scatter(g, w.x, m.y + 1.4, w.z, L.chips, 20, 6, 0.12, 0.6, 7, 3); thud(g, 60, 260, 0.2); shake(0.4); });
    },
  },
};

export default makeGrand('sigrunn', {
  look: L,
  height: 2.5,
  rageText: 'THE RAVEN TAKES WING',
  build: buildSigrunn,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: letsGo, gone: DONE.gone }),
  tones: { longthrust: [520, 0.3, 'triangle'], shieldbash: [130, 0.4, 'square'], palesweep: [260, 0.5, 'sawtooth'], spearfall: [660, 0.7, 'triangle'], shieldrush: [180, 0.6, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, L, i.point(0, 0.3), { rate: 14, r: 1.1 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
