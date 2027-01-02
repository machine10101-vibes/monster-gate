import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { COIN_LOOK as P, LIME_LOOK, MAGENTA_LOOK, MOON_LOOK, TEAL_LOOK as L } from '../gildPaint.js';
import { beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { DONE, MOVES, buildPennyseer, goes, paysOut } from '../pennyseer.js';
import { PENNY_R, SEER, SEER_U as U, pennyseerForm } from '../pennyseerForm.js';
import { withStage } from '../specialStage.js';
import { stage as cards } from '../specials/pennyseer.js';

/**
 * Madame Ninepence, the Penny Seer (src/data/midCasBosses.js). The cabinet round on one claw; a hand of cards; a line of light; pennies, and big ones; and a
 * sign that is a lie.
 */
const KIT = GRAND_KITS.pennyseer.kit;
const { cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const thing = (id) => () => { const g = new Group(); (hung ||= hangForm(pennyseerForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [card, penny] = [thing('card'), thing('penny')];
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** A place on the cabinet, in her form's units, in the hall. */
const on = (m, x, y, z) => { const b = m.model.parts.body; return b.localToWorld(b.position.clone().set(x * U, (y - SEER.box[1]) * U, z * U)); };
const dark = (g, x, y, z, r) => g.vfx.plume(x, y, z, { color: [0x3a2c4a, 0x1a1626], count: 10, spread: r, out: 2, up: 0.5, size: 1.2, life: 1, grow: 1.8, alpha: 0.5 });
const DEAL = 15;
/** How long a big penny is in the air. */
const DROPS = 0.42;
export const PENNY_SIZE = 7;

const moves = {
  // Round, and round again, on the one foot.
  clawwaltz: {
    live(m, i) { if (i.at > 0 && i.at < 0.56) for (const { R } of monsterEvents(m, 'whirls', 60)) { const a = R() * TAU; const d = 2.4 + R() * 2.6; m.game.fx.emit(m.x + sin(a) * d, m.y + 0.3 + R() * 1.6, m.z + cos(a) * d, cos(a) * 5, 0.8, -sin(a) * 5, [P.hue, P.hi, MAGENTA_LOOK.hue][floor(R() * 3)], 0.1, 0.5, 0); } },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      boom(g, P, x, y, z, s.r, { k: 0.8, light: 5 });
      for (let n = 0; n < 6; n++) later(g, n * 0.09, () => { edge(g, n & 1 ? MAGENTA_LOOK : P, x, y + 0.7 + 0.16 * (n % 3), z, yaw + n * 1.9, s.r - 0.5, { sweep: 2.2, thick: 0.8, life: 0.2 }); sfx([392, 494, 494, 370, 440, 440][n], 0.14, 'triangle', 0.12, 0); });
      later(g, 0.5, () => { thud(g, 60, 240, 0.2); g.vfx.crack(x, y, z, 1.6); });
      thud(g, 80, 260, 0.16);
      shake(0.6);
    },
  },
  // Pick one. Pick all of them.
  cutthedeck: {
    stage(put, s, { m }) {
      if (s < 0 || s > 0.9) return;
      const w = from(m); const { l, w: wide } = KIT.skills.cutthedeck;
      const ways = KIT.lines('cutthedeck', w.yaw);
      for (let i = 0; i < DEAL; i++) {
        const u = clamp01((s - 0.012 * ((i * 4) % DEAL)) / 0.28);
        if (!u) continue;
        // Some down each of the lanes, one behind another.
        const a = ways[i % ways.length];
        const n = floor(i / ways.length);
        const e = (((n * 2) % 5) / 4 - 0.5) * (wide - 1.1);
        const d = 1.6 + (l - 2.6 - n * 1.8) * u;
        // They spin, flat, and go in by a corner.
        const k = 3.6 * (1 - clamp01((s - 0.66) / 0.24));
        put(`card${i}`, card, w.x + sin(a) * d + cos(a) * e, m.y + 2.3 * (1 - u) + 0.5 + 0.4 * sin(u * PI), w.z + cos(a) * d - sin(a) * e, { ry: u < 1 ? a + s * 30 + i : a, rx: u < 1 ? PI / 2 : 0.5, rz: u < 1 ? 0 : 0.6 - (i % 3) * 0.5, sx: k, sy: k, sz: k * 0.3 });
      }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => later(g, n * 0.03, () => lane(g, n & 1 ? MAGENTA_LOOK : L, x, y, z, a, 2, s.l, s.w, { secs: 0.24, k: 0.4, tear: n === 1 })));
      for (let n = 0; n < 8; n++) later(g, n * 0.025, () => sfx(1400 - 70 * n, 0.04, 'square', 0.07, -500));
      const q = on(m, 0, 48, 12);
      g.vfx.ring(q.x, q.y, q.z, { axis: 'cam', color: L.hi, r0: 0.3, r1: 2, life: 0.26, thick: 0.3 });
      thud(g, 110, 520, 0.12);
      shake(0.45);
    },
  },
  // She looks along it, and you are at the other end.
  crystalgaze: {
    live(m, i) {
      const q = on(m, ...SEER.ball);
      if (i.at < 0) gather(m, L, q, { rate: 34, r: 1.6, size: 0.09, key: 'looks' });
      else if (i.at < 0.5) for (const { R } of monsterEvents(m, 'shaft', 50)) { const w = from(m); const d = 1 + R() * 13; m.game.fx.emit(w.x + sin(w.yaw) * d + (R() - 0.5), m.y + 0.6 + R() * 1.6, w.z + cos(w.yaw) * d + (R() - 0.5), 0, 0.8, 0, R() < 0.5 ? L.hi : MOON_LOOK.hue, 0.1, 0.5, 0); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const q = on(m, ...SEER.ball);
      const end = { x: x + sin(yaw) * (s.l - 0.4), y: y + 0.5, z: z + cos(yaw) * (s.l - 0.4) };
      beam(g, L, q, end, 1.7, 0.5);
      beam(g, MOON_LOOK, q, end, 0.7, 0.6);
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.14, k: 0.5, tear: false });
      for (let n = 0; n < 4; n++) { const d = 3 + n * 3.4; g.vfx.ring(x + sin(yaw) * d, y + 1.4, z + cos(yaw) * d, { axis: 'cam', color: n & 1 ? MOON_LOOK.hue : L.hue, r0: 1.4, r1: 0.2, life: 0.4, thick: 0.16 }); }
      g.vfx.flash(q.x, q.y, q.z, L.hue, 7, 0.4, 16);
      sfx(880, 0.6, 'sine', 0.16, 400);
      sfx(220, 0.5, 'sawtooth', 0.1, 0);
      shake(0.5);
    },
  },
  // It pays out.
  coinstorm: {
    stage(put, s, { m }) {
      if (s < -0.4 || s > 1) return;
      const w = from(m);
      KIT.spots('coinstorm', w.x, w.z, w.yaw).forEach((q, i) => {
        const late = 0.02 * (i % 3);
        const u = (s + DROPS - late) / DROPS;
        if (u < 0) return;
        const k = 1 - clamp01((s - 0.75) / 0.25);
        // Down on its edge; and round and round, and flat.
        const lies = clamp01((s - late) / 0.55);
        const r = PENNY_R * U * PENNY_SIZE;
        put(`penny${i}`, penny, q.x, m.y + (u < 1 ? r + 9 * (1 - u * u) : r * cos(lies * PI * 0.5) + 0.06), q.z, { ry: i + (u < 1 ? 0 : 9 * lies * (2 - lies)), rx: u < 1 ? 0 : -lies * PI * 0.5, s: PENNY_SIZE * k });
      });
    },
    live(m, i) {
      const q = on(m, ...SEER.lid);
      if (i.at < 0) { for (const { R } of monsterEvents(m, 'clinks', i.at > -0.7 ? 16 : 7)) { m.game.audio?.tone?.(1500 + 900 * R(), 0.05, 'triangle', 0.05, -200); m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 2, 2, (R() - 0.5) * 2, P.hue, 0.1, 0.6, 9); } return; }
      if (i.at < 0.7) for (const { R } of monsterEvents(m, 'pays', 110)) { const a = R() * TAU; const v = 1 + 4 * R(); m.game.fx.emit(q.x, q.y, q.z, sin(a) * v, 7 + 3 * R(), cos(a) * v, P.chips[floor(R() * 4)], 0.14, 1.3, 14); }
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, n) => later(g, 0.02 * (n % 3), () => { boom(g, P, q.x, q.y, q.z, q.r, { k: 0.6, crack: n % 2 === 0, light: n ? 0 : 6 }); scatter(g, q.x, q.y + 0.4, q.z, P.chips, 9, 4, 0.14, 0.9, 5, 12); sfx(1000 + 130 * n, 0.3, 'triangle', 0.08, -60); }));
      later(g, 0.3, () => thud(g, 48, 150, 0.26));
      thud(g, 70, 300, 0.2);
      shake(0.8);
    },
  },
  // It is not.
  outoforder: {
    live(m, i) {
      if (i.at < -0.9) for (const { R } of monsterEvents(m, 'fizz', 14)) { const q = on(m, (R() - 0.5) * 32, 64, 13); m.game.vfx.sparks(q.x, q.y, q.z, [LIME_LOOK.hi, LIME_LOOK.hue], 4, 3, 0.07, 0.3, 6, 3, 0.8); m.game.audio?.tone?.(160 + 80 * R(), 0.05, 'sawtooth', 0.06, -60); }
      if (i.at > -0.5 && i.at < 0) for (const { R } of monsterEvents(m, 'murk', 9)) { const a = R() * TAU; dark(m.game, m.x + sin(a) * 2, m.y + 0.3, m.z + cos(a) * 2, 0.8); }
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, LIME_LOOK, x, y, z, s.r0, s.r, { secs: 0.22, n: 12, k: 0.5 });
      later(g, 0.08, () => hoop(g, MAGENTA_LOOK, x, y, z, s.r0 + 0.6, s.r, { secs: 0.24, n: 9, k: 0.4, heave: false }));
      // Out of every bulb of it at once.
      for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU; g.vfx.streak({ x: x + sin(a) * s.r0, y: y + 3.2, z: z + cos(a) * s.r0 }, { x: x + sin(a) * (s.r - 0.5), y: y + 0.3, z: z + cos(a) * (s.r - 0.5) }, { color: n & 1 ? LIME_LOOK.hue : LIME_LOOK.hi, width: 0.24, life: 0.34 }); }
      g.vfx.flash(x, y + 3.4, z, LIME_LOOK.hi, 11, 0.5, 24);
      chime(g, 1047, 0.14, 6);
      thud(g, 40, 130, 0.3);
      sfx(440, 0.5, 'square', 0.12, 500);
      shake(0.9);
    },
  },
};

export default makeGrand('pennyseer', {
  look: L,
  height: 2.75,
  rageText: 'NO KIND CARDS LEFT',
  build: buildPennyseer,
  body: withStage(carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), goes, dies: paysOut, gone: DONE.gone }), cards),
  head: { fwd: 0.1, up: 1.75 },
  tones: { clawwaltz: [392, 0.9, 'triangle'], cutthedeck: [700, 0.5, 'triangle'], crystalgaze: [523, 1, 'sine'], coinstorm: [1200, 0.9, 'triangle'], outoforder: [120, 1.1, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, MAGENTA_LOOK, i.point(0, 0.3), { rate: 9, r: 1.3, up: 1.6 });
    for (const { R } of monsterEvents(m, 'swims', 2)) { const q = on(m, ...SEER.ball); m.game.fx.emit(q.x + (R() - 0.5) * 0.3, q.y + 0.2, q.z, 0, 0.3, 0, L.hi, 0.05, 1, -0.1); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
