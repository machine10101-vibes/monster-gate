import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { geyser } from '../../impactFx.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { DONE, MOVES, buildHrodvar, letsGo } from '../hrodvar.js';
import { BERG, HRODVAR_U as U, OAR, hrodvarForm } from '../hrodvarForm.js';
import { boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BRINE_LOOK, RIME_LOOK as L, WAKE_LOOK } from '../rimePaint.js';

/**
 * Jarl Hrodvar, the Icebound: he went down with his ship and would not have it said that he had stopped (src/data/lowBosses.js). The axe over his head, and down; the axe up through
 * the floor, and the wake of it all the way to the wall; one stroke of the oars, his and theirs; the anchor, and all that is on the ice comes in with it; and six bergs.
 */
const KIT = GRAND_KITS.rimejarl.kit;
const { cos, max, min, PI, sin } = Math;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const piece = (id, rises = false) => () => { const g = new Group(); g.userData.rises = rises; (hung ||= hangForm(hrodvarForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [fangs, berg, oar, grasp] = ['fangs', 'berg', 'oar', 'grasp'].map((id) => piece(id, true));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const springs = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);

const moves = {
  // By the side of the dragon and down. What it goes into stands up round it.
  wakecleave: {
    stage(put, s, { m }) {
      if (s < 0 || s > 1.05) return;
      const w = from(m), [q] = KIT.spots('wakecleave', w.x, w.z, w.yaw);
      for (let i = 0; i < 7; i++) {
        const a = w.yaw + (i - 3) * 0.5, r = q.r * (0.62 - 0.06 * (i % 2)), x = q.x + sin(a) * r, z = q.z + cos(a) * r;
        const k = clamp01((s - 0.02 - 0.012 * Math.abs(i - 3)) / 0.1), gone = clamp01((1.05 - s) / 0.26);
        if (k > 0) put(`up${i}`, fangs, x, floorAt(m, x, z) - 2.2 * (1 - gone), z, { ry: a, s: 1.7 + 0.3 * (i % 3), sy: (1.9 + 0.4 * (i % 2)) * max(0.02, springs(k)) });
      }
    },
    live(m, i) { if (i.at < -0.1) gather(m, WAKE_LOOK, i.head(-0.6, 1), { rate: 18, r: 2.6 }); },
    strike(m, { g, marks: [q], yaw, point, sfx, shake }) {
      const at = point(1.2, 0.5);
      edge(g, WAKE_LOOK, at.x, at.y, at.z, yaw, 6, { sweep: 1, thick: 2, life: 0.26 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1 });
      later(g, 0.05, () => geyser(g, q.x, q.y, q.z, q.r * 0.4, { color: BRINE_LOOK.hue, foam: BRINE_LOOK.hi, tall: 1 }));
      thud(g, 38, 170, 0.3);
      later(g, 0.03, () => sfx(900, 0.34, 'square', 0.06, -700));
      shake(0.8);
    },
  },
  // Up through the floor with the corner of it; and the floor goes on.
  frostwake: {
    stage(put, s, { m }) {
      if (s < 0 || s > 1.2) return;
      const w = from(m), { l } = KIT.skills.frostwake;
      for (let i = 0; i < 10; i++) {
        const d = 2.6 + (i * (l - 3.8)) / 9, off = (i % 2 ? 1 : -1) * 0.3, late = 0.028 * i;
        const k = clamp01((s - late) / 0.1), gone = clamp01((1.0 + late * 0.7 - s) / 0.24);
        const x = w.x + sin(w.yaw) * d + cos(w.yaw) * off, z = w.z + cos(w.yaw) * d - sin(w.yaw) * off;
        if (k > 0 && gone > 0) put(`f${i}`, fangs, x, floorAt(m, x, z) - 2.4 * (1 - gone), z, { ry: w.yaw + 0.3 * sin(i * 2.6), s: 1.8 + 0.06 * i, sy: (1.9 + 0.09 * i) * max(0.02, springs(k)) });
      }
    },
    live(m, i) { if (i.at < -0.1) rise(m, WAKE_LOOK, i.point(-1.4, 0.1, -1.3), { rate: 20, r: 1.2, up: 1.4 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.6, s.l, s.w, { secs: 0.3, k: 0.55 });
      thud(g, 46, 150, 0.24);
      for (let k = 0; k < 6; k++) later(g, 0.03 + 0.05 * k, () => { sfx(1200 - 120 * k, 0.14, 'square', 0.045, -700); shake(0.2); });
      shake(0.5);
    },
  },
  // One stroke. There is an oar down each of the three lines, and it goes with his.
  oarsweep: {
    stage(put, s, { m, windS }) {
      const at = s < 0 ? (s * MOVES.oarsweep.wind) / windS : s;
      if (at < -0.6 || at > 0.62) return;
      const w = from(m), { l } = KIT.skills.oarsweep;
      const k = clamp01((at + 0.6) / 0.24) * clamp01((0.62 - at) / 0.16);
      const pulls = clamp01((at + 0.1) / 0.3), dips = sin(PI * clamp01((at + 0.14) / 0.42));
      KIT.lines('oarsweep', w.yaw).forEach((yaw, j) => {
        const a = yaw + 0.13 - 0.26 * pulls;
        put(`oar${j}`, oar, w.x + sin(a) * 1.2, m.y + 1.5 - 0.3 * dips, w.z + cos(a) * 1.2, { ry: a, rx: 0.02 + 0.15 * dips, s: 1.9 * k, sz: ((l - 1.3) / (OAR * U)) * (0.3 + 0.7 * k) });
      });
    },
    strike(m, { g, s, x, y, z, yaw, lines, point, sfx, shake }) {
      const at = point(0.4, 0.56);
      edge(g, WAKE_LOOK, at.x, at.y, at.z, yaw, 7.2, { sweep: 2.6, thick: 2.2, life: 0.3 });
      lines.forEach((a, i) => later(g, 0.02 + i * 0.05, () => {
        lane(g, BRINE_LOOK, x, y, z, a, 1.8, s.l, s.w, { secs: 0.24, k: 0.42, tear: false });
        geyser(g, x + sin(a) * (s.l - 1.6), y, z + cos(a) * (s.l - 1.6), 0.8, { color: WAKE_LOOK.hue, foam: BRINE_LOOK.hi, tall: 0.7 });
        sfx(180 - 20 * i, 0.4, 'sawtooth', 0.07, -90);
      }));
      thud(g, 56, 260, 0.24);
      shake(0.5);
    },
  },
  // His fist in the floor; he has it; and up. All round him hands come out of the ice, to help.
  downdrag: {
    stage(put, s, { m, t, windS }) {
      const at = s < 0 ? (s * MOVES.downdrag.wind) / windS : s;
      if (at < -0.8 || at > 0.9) return;
      const w = from(m), { r0, r } = KIT.skills.downdrag;
      const hauls = clamp01((at + 0.04) / 0.34);
      for (let i = 0; i < 18; i++) {
        const out = i % 3, late = 0.05 * ((i * 7) % 6);
        const k = clamp01((at + 0.72 - late) / 0.3) * clamp01((0.9 - late * 0.6 - at) / 0.24);
        if (k <= 0) continue;
        const a = i * (PI / 9) + 0.12 * out, d = (r0 + 1.3 + ((r - r0 - 2.2) * out) / 2) - 0.9 * hauls;
        const x = w.x + sin(a) * d, z = w.z + cos(a) * d;
        put(`h${i}`, grasp, x, floorAt(m, x, z) - 1.4 * (1 - k), z, { ry: a + PI + 0.16 * sin(t * 3 + i), rx: 0.1 + 0.62 * hauls + 0.06 * sin(t * 4 + i * 2), s: (1.7 + 0.3 * out) * (0.4 + 0.6 * k) });
      }
    },
    live(m, i) {
      const at = i.at;
      if (at < -0.1 && at > -0.8) { rise(m, L, i.point(1.4, 0.1, 0.6), { rate: 30, r: 0.9, up: 1.6, size: 0.09 }); }
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(1.4, 0, 0.6);
      boom(g, L, at.x, y, at.z, 2, { k: 0.6 });
      // It comes in, and not out.
      for (let k = 0; k < 4; k++) later(g, k * 0.06, () => g.vfx.ring(x, y + 0.14, z, { color: k % 2 ? WAKE_LOOK.hi : WAKE_LOOK.hue, r0: s.r - 0.6 - k * 0.9, r1: s.r0 * 0.5, life: 0.5, thick: 0.24 }));
      hoop(g, WAKE_LOOK, x, y, z, s.r0, s.r, { secs: 0.22, n: 12, k: 0.4 });
      thud(g, 34, 110, 0.3);
      for (let k = 0; k < 6; k++) later(g, k * 0.05, () => sfx(300 + 40 * (k % 2), 0.08, 'square', 0.06, -120));
      tone(g, 70, 0.9, 'sawtooth', 0.12, 50);
      shake(0.7);
    },
  },
  // He knocks, and they come.
  bergfall: {
    stage(put, s, { m }) {
      if (s < -0.42 || s > 1.3) return;
      const w = from(m);
      KIT.spots('bergfall', w.x, w.z, w.yaw).forEach((q, j) => {
        const down = clamp01((s + 0.42) / (0.42 + 0.02 * j)) ** 1.6, gone = clamp01((1.2 - s - 0.04 * j) / 0.4);
        const size = (q.r * 0.82) / (11 * U);
        const jolt = s > 0 ? 0.1 * sin(s * 70) * max(0, 1 - s * 6) : 0;
        put(`berg${j}`, berg, q.x, floorAt(m, q.x, q.z) - 0.4 + 13 * (1 - down) + jolt - BERG * U * size * (1 - gone), q.z, { ry: Math.atan2(w.x - q.x, w.z - q.z) + 0.4 * sin(j * 2.1), rx: 0.1 * sin(j * 1.9), rz: 0.1 * cos(j * 2.7), s: size });
      });
    },
    live(m, i) { if (i.at < -0.2) gather(m, WAKE_LOOK, i.head(0, 1.6, 0.6), { rate: 26, r: 3 }); },
    strike(m, { g, y, marks, point, sfx, shake }) {
      const at = point(1.4, 0, -0.5);
      boom(g, WAKE_LOOK, at.x, y, at.z, 1.8, { k: 0.5, light: 3 });
      marks.forEach((q, i) => later(g, i * 0.02, () => { boom(g, L, q.x, q.y, q.z, q.r, { k: 0.6, light: i ? 0 : 4 }); sfx(620 - 60 * i, 0.3, 'square', 0.045, -420); }));
      later(g, 0.04, () => geyser(g, marks[0].x, marks[0].y, marks[0].z, 1, { color: BRINE_LOOK.hue, foam: BRINE_LOOK.hi, tall: 0.8 }));
      thud(g, 30, 110, 0.32);
      shake(0.85);
    },
  },
};

export default makeGrand('rimejarl', {
  look: L,
  height: 2.3,
  rageText: 'THE ICE LETS THE JARL OUT',
  build: buildHrodvar,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: letsGo, gone: DONE.gone }),
  tones: { wakecleave: [92, 0.6, 'sawtooth'], frostwake: [150, 0.7, 'sawtooth'], oarsweep: [110, 0.6, 'triangle'], downdrag: [58, 1.1, 'sawtooth'], bergfall: [220, 1, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) { rise(m, WAKE_LOOK, i.point(0, 0.3), { rate: 18, r: 1.4 }); if (i.hit && i.at < 0.1) scatter(m.game, i.point().x, i.point(0, 1.4).y, i.point().z, WAKE_LOOK.chips, 1, 3, 0.1, 0.6, 5, 3); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
