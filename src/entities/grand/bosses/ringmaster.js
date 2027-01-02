import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { FIRE_LOOK, LIME_LOOK as L, MAGENTA_LOOK, MOON_LOOK, SHOW, TEAL_LOOK } from '../gildPaint.js';
import { beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { CANE, DRAPE, RING_U as U, ringmasterForm } from '../ringmasterForm.js';
import { DONE, MOVES, buildRingmaster, caneTop, takesItOff } from '../ringmaster.js';
import { stage as showStage } from '../specials/ringmaster.js';
import { withStage } from '../specialStage.js';

/**
 * Mister Midnight, the Ringmaster (src/data/midCasBosses.js). The moon comes down on you; the whip is at the end of the lane; his hat is not empty; there are six spotlights, and he
 * is in all of them; and that is the curtain.
 */
const KIT = GRAND_KITS.ringmaster.kit;
const { cos, floor, max, min, PI, sin } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));

let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(ringmasterForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const PROPS = ['ball', 'club', 'trunk'].map(piece);
const drape = piece('curtain');
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const inHand = (m) => { const o = m.model.parts.hat; return o.localToWorld(o.position.clone().set(0, 2 * U, 0)); };
/** The breadths of it there are round the ring. */
const BREADTHS = 16;

const moves = {
  // Twice round his fingers, and then it is the moon that hits you.
  caneflourish: {
    live(m, i) { if (i.at < -0.05) { const q = caneTop(m, CANE.moon); for (const { R } of monsterEvents(m, 'moonlit', 34)) m.game.fx.emit(q.x, q.y, q.z, R() - 0.5, R() - 0.5, R() - 0.5, R() < 0.4 ? L.hue : MOON_LOOK.hue, 0.09, 0.5, 1); } },
    strike(m, { g, x, y, z, yaw, marks, sfx, shake }) {
      edge(g, MOON_LOOK, x, y + 2.2, z, yaw, 6.6, { sweep: 1.5, thick: 1.2, life: 0.24 });
      for (const k of marks) {
        boom(g, MOON_LOOK, k.x, k.y, k.z, k.r, { k: 1, light: 7 });
        // All round the rim of it, one after another.
        for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU; later(g, n * 0.022, () => g.vfx.sparks(k.x + sin(a) * k.r * 0.8, k.y + 0.3, k.z + cos(a) * k.r * 0.8, [L.hi, L.hue], 6, 3, 0.1, 0.6, 6, 4, 0.3)); }
      }
      thud(g, 48, 150, 0.24);
      later(g, 0.05, () => sfx(880, 0.5, 'triangle', 0.1, 60));
      shake(0.7);
    },
  },
  // Over his shoulder; and you have been hit before you hear it.
  whipcrack: {
    live(m, i) { if (i.at < 0 && i.at > -0.14) { const q = caneTop(m, 0); m.game.fx.emit(q.x, q.y, q.z, 0, 1, 0, L.hue, 0.06, 0.3, 0); } },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, MAGENTA_LOOK, x, y, z, yaw, 2.4, s.l, s.w, { secs: 0.05, k: 0.34, tear: false });
      for (let d = 3; d < s.l - 1; d += 1.6) g.fx.dust(x + sin(yaw) * d, y, z + cos(yaw) * d, 3, 1.4, 0xa89878);
      const e = { x: x + sin(yaw) * (s.l - 0.9), y: y + 0.7, z: z + cos(yaw) * (s.l - 0.9) };
      g.vfx.ring(e.x, e.y, e.z, { axis: 'cam', color: 0xffffff, r0: 0.1, r1: 1.1, life: 0.16, thick: 0.3 });
      g.vfx.flash(e.x, e.y + 0.4, e.z, L.hi, 7, 0.14, 12);
      g.vfx.sparks(e.x, e.y, e.z, [L.hi, MAGENTA_LOOK.hi, L.hue], 24, 7, 0.1, 0.5, 6, 3, 1);
      sfx(2600, 0.05, 'square', 0.24, -2300);
      later(g, 0.04, () => sfx(180, 0.3, 'sawtooth', 0.1, -120));
      shake(0.45);
    },
  },
  // He takes it off to you. There was a good deal in it.
  hattrick: {
    stage(put, s, { m }) {
      if (s < -0.5 || s > 0.95) return;
      const w = from(m);
      KIT.spots('hattrick', w.x, w.z, w.yaw).forEach((k, i) => {
        const own = PROPS[i % 3];
        const fall = clamp01((s + 0.5 - (i % 4) * 0.03) / (0.5 - (i % 4) * 0.03));
        const on = s < 0 ? fall : 1;
        const hop = s > 0 ? 0.9 * max(0, sin(min(PI, s * 9))) * (i % 3 === 2 ? 0.2 : 1) : 0;
        const size = [4.6, 4.2, 5.2][i % 3] * (1 - clamp01((s - 0.7) / 0.25));
        put(`prop${i}`, own, k.x, m.y + [0.56, 0.9, 0.6][i % 3] * (size / 4.6) + 12 * (1 - on * on) + hop, k.z, { ry: i * 1.9, rx: (1 - on) * (3 + i) + (i % 3 === 1 ? 0.3 * sin(min(3, s * 6)) : 0), rz: i % 3 === 0 ? s * 3 : 0, s: size });
      });
    },
    live(m, i) {
      if (i.at > -1 && i.at < 0.3) { const q = inHand(m); for (const { R } of monsterEvents(m, 'hatful', i.at > -0.2 ? 46 : 20)) m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 3, i.at > -0.2 ? -1 : 2.6 * R(), (R() - 0.5) * 3, SHOW[floor(R() * 4)].hue, 0.1, 0.9, 4); }
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((k, i) => {
        const C = SHOW[i % 4];
        boom(g, C, k.x, k.y, k.z, k.r, { k: 0.7, crack: i % 3 === 2, light: i % 2 ? 0 : 4 });
        later(g, 0.72 + i * 0.02, () => g.vfx.plume(k.x, k.y + 0.6, k.z, { color: [C.hi, C.hue, 0xe0d0a8], count: 4, spread: 0.5, out: 1.4, up: 1.6, size: 0.7, life: 0.7, grow: 2, alpha: 0.5 }));
        later(g, i * 0.03, () => sfx([180, 420, 90][i % 3], 0.2, ['sine', 'triangle', 'square'][i % 3], 0.12, -60));
      });
      chime(g, 1047, 0.08, 4);
      shake(0.6);
    },
  },
  // Lights. All of them.
  limelight: {
    live(m, i) {
      if (i.at > -0.05) return;
      // They look for him about the floor, and do not find him.
      const g = m.game;
      for (const { R } of monsterEvents(m, 'searching', 9)) { const [a, d] = [R() * TAU, 3 + 8 * R()]; g.vfx.ring(m.x + sin(a) * d, m.y + 0.1, m.z + cos(a) * d, { color: L.hue, r0: 1, r1: 1.3, life: 0.3, thick: 0.14, gain: 0.5 }); }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      boom(g, L, x, y, z, 2.2, { k: 0.5, crack: false, light: 9 });
      g.vfx.prism(x, y, z, { kind: 'light', color: L.hue, core: 0xffffff, w: 3.6, h: 16, rise: 0.02, hold: 0.45, fall: 0.3, taper: 0.5, alpha: 0.5 });
      lines.forEach((a, n) => {
        const C = SHOW[[0, 3, 1][n % 3]];
        // Down from the king pole, and out along the floor.
        for (let k = 0; k < 4; k++) later(g, k * 0.05, () => { const d = 2.6 + (k + 0.5) * ((s.l - 3.4) / 4); beam(g, C, { x: x + sin(a) * 2, y: y + 13, z: z + cos(a) * 2 }, { x: x + sin(a) * d, y: y + 0.2, z: z + cos(a) * d }, 1.3, 0.3); g.vfx.ring(x + sin(a) * d, y + 0.12, z + cos(a) * d, { color: C.hi, r0: 0.4, r1: 1.1, life: 0.4, thick: 0.3 }); });
        lane(g, C, x, y, z, a, 1.6, s.l, s.w, { secs: 0.18, k: 0.5, tear: false });
      });
      for (const [n, hz] of [262, 330, 392, 523].entries()) later(g, n * 0.03, () => sfx(hz, 0.6, 'sawtooth', 0.05, 0));
      thud(g, 70, 400, 0.2);
      shake(0.6);
    },
  },
  // He had hold of the end of it all the time.
  curtaincall: {
    stage(put, s, { m }) {
      if (s < -0.5 || s > 0.95) return;
      const w = from(m);
      const { r0, r } = KIT.skills.curtaincall;
      const drawn = clamp01((s + 0.02) / 0.5);
      const out = r0 + 0.5 + (r - r0 - 1.4) * clamp01(s / 0.6) ** 0.8;
      const up = (1 - clamp01((s - 0.66) / 0.28));
      for (let i = 0; i < BREADTHS; i++) {
        // Gathered at his right hand, and then all the way round.
        const u = i / BREADTHS;
        const on = s < 0 ? (i < 2 ? clamp01((s + 0.5) / 0.4) : 0) : clamp01((drawn - u) * 10 + 0.4);
        if (!on) continue;
        const a = w.yaw + 0.9 - min(u, drawn) * TAU;
        const size = ((out * TAU) / BREADTHS / (DRAPE.wide * U)) * 1.06;
        put(`drape${i}`, drape, w.x + sin(a) * out, m.y + 3.9 * on, w.z + cos(a) * out, { ry: a, rx: -0.1 * sin(s * 12 + i), sx: size, sy: (3.8 / (DRAPE.long * U)) * max(0.02, up), sz: size * 0.8 * (0.6 + 0.4 * up), s: on * up > 0.01 ? 1 : 0 });
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, FIRE_LOOK, x, y, z, s.r0, s.r, { secs: 0.34, n: 12, k: 0.2, heave: true });
      for (let n = 0; n < 16; n++) { const a = yaw + 0.9 - (n / 16) * TAU; later(g, (n / 16) * 0.5, () => { const d = (s.r0 + s.r) / 2; g.vfx.plume(x + sin(a) * d, y + 0.2, z + cos(a) * d, { color: [0xa82830, 0x4a2a5c, 0xa89878], count: 3, spread: 1, out: 2, up: 1.2, size: 1, life: 0.8, grow: 2, alpha: 0.5 }); scatter(g, x + sin(a) * d, y + 3, z + cos(a) * d, [L.hi, L.hue, MAGENTA_LOOK.hue], 4, 2, 0.1, 0.9, 5, 1); }); }
      tone(g, 300, 0.7, 'sawtooth', 0.09, 420);
      later(g, 0.5, () => { thud(g, 54, 200, 0.2); sfx(1400, 0.1, 'triangle', 0.08, -700); });
      shake(0.5);
    },
  },
};

/** His end, as it looks: the lights go; and there is a little sawdust where he sat. */
function lastOf(m, u) {
  const g = m.game;
  if (!g) return;
  const E = (m.midnightEnd ||= {});
  const once = (k, at, f) => { if (u > at && !E[k]) { E[k] = true; f(); } };
  const note = (hz, secs, vol, slide = 0) => tone(g, hz, secs, 'triangle', vol, slide);
  once('cane', DONE.cane + 0.55, () => note(520, 0.2, 0.08, -120));
  once('hat', DONE.drops + 0.5, () => { const o = m.model.parts.hat; const q = o.getWorldPosition(o.position.clone()); g.fx?.dust?.(q.x, m.y, q.z, 8, 1.2, 0xa89878); note(110, 0.2, 0.12, -40); });
  once('mask', DONE.lets + 0.5, () => note(1180, 0.5, 0.08, -90));
  [0, 1, 2, 3].forEach((i) => once(`tick${i}`, DONE.watch[1] + i * 0.28, () => note(1900, 0.03, 0.05)));
  once('sits', DONE.sits[1], () => { g.fx?.dust?.(m.x, m.y, m.z, 14, 1.8, 0xa89878); note(66, 0.35, 0.14, -20); });
  // The tune he came in to, a good deal slower.
  [392, 330, 262].forEach((hz, i) => once(`tune${i}`, DONE.sits[1] + 0.15 + i * 0.24, () => note(hz, 0.5, 0.06)));
  if (u > DONE.gone - 0.5) for (const { R } of monsterEvents(m, 'lastlight', 20)) g.fx?.emit?.(m.x + (R() - 0.5) * 2, m.y + 2.4 * R(), m.z + (R() - 0.5) * 2, 0, 0.8, 0, R() < 0.5 ? L.hue : MOON_LOOK.hue, 0.07, 0.9, -0.5);
}

export default makeGrand('ringmaster', {
  look: L,
  height: 2.75,
  rageText: 'THE SHOW GOES ON',
  build: buildRingmaster,
  body: withStage(fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: (m, dt, u) => { takesItOff(m, dt, u); lastOf(m, u); }, gone: DONE.gone }), showStage),
  tones: { caneflourish: [520, 0.4, 'triangle'], whipcrack: [240, 0.5, 'sawtooth'], hattrick: [700, 0.6, 'triangle'], limelight: [131, 1.1, 'sine'], curtaincall: [196, 0.8, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) { rise(m, L, i.point(0, 0.2), { rate: 10, r: 1, up: 1.8 }); gather(m, TEAL_LOOK, i.point(0, 1.6), { rate: 5, r: 2, size: 0.1, key: 'houselights' }); }
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
