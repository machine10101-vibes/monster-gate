import { Group } from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { DONE, MOVES, TOSS, buildAmanita, goesDown } from '../amanita.js';
import { AMANITA_U as U, amanitaForm } from '../amanitaForm.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { CAP_LOOK, VEIL_LOOK as L } from '../sporePaint.js';

/**
 * Amanita, the Veiled Bride (src/data/lowCasBosses.js). The hall was got ready for her and it still is, and so is she. One dances with her as long as one is able.
 */
const KIT = GRAND_KITS.amanita.kit;
const S = GRAND_BOSSES.amanita.scale;
const { cos, max, min, PI, sin } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
const PETALS = [0xffffff, 0xeadfcc, 0xe2402c];

let hung = null;
const piece = (id) => () => { const g = new Group(); g.userData.rises = true; (hung ||= hangForm(amanitaForm(), U)).joint(g, [0, 0, 0], id); return g; };
const BUNCH = piece('bouquet');
const SPRIG = piece('sprig');
const TOADS = [0, 1, 2].map((i) => piece(`toad${i}`));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const floorAt = (m, x, z) => m.game.world.heightAt(x, z);
/** In three time: (how high, how long) a note, one and two and three. */
const three = (g, at, low, hi) => [low, hi, hi].forEach((f, i) => later(g, at + 0.2 * i, () => tone(g, f, 0.3, 'triangle', i ? 0.06 : 0.1)));
/** The toadstools of her ring: [which way, how far out, which, how big]. None of them is nearer than where it is safe, nor past where it is not. */
const RINGED = Array.from({ length: 26 }, (_, i) => { const far = i % 2; return [(i / 26) * TAU + 0.06 * sin(i * 5), far ? 7.9 + 0.7 * sin(i * 2.3) : 5.3 + 0.5 * sin(i * 3.1), (i * 2) % 3, 0.9 + 0.25 * sin(i * 1.7)]; });

const moves = {
  // On the point of one foot; and both knives are out.
  pirouette: {
    live(m, i) {
      if (i.at < -0.1) gather(m, L, i.point(0, 1), { rate: 18, r: 2.4 });
      if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'whirls', 60)) { const a = R() * TAU, r = 2.6 + 1.6 * R(); m.game.fx.emit(m.x + sin(a) * r, m.y + 1 + 1.6 * R(), m.z + cos(a) * r, cos(a) * -7, 0.6, sin(a) * 7, PETALS[(R() * 3) | 0], 0.08, 0.6, 0.6); }
    },
    strike(m, { g, s, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8, crack: false, light: 2.4 });
      for (let k = 0; k < 3; k++) later(g, 0.16 * k, () => { g.vfx.ring(q.x, m.y + 1.5 + 0.3 * k, q.z, { color: k % 2 ? 0xffffff : 0xc8d4d8, r0: 1.4, r1: s.r - 0.2, life: 0.3, thick: 0.1 }); sfx(900 + 160 * k, 0.16, 'sawtooth', 0.05, -420); });
      three(g, 0, 330, 494);
      shake(0.45);
    },
  },
  // She lifts the veil. What comes off it goes as far as the end of the table.
  veilcut: {
    live(m, i) { if (i.at < -0.1) gather(m, L, i.head(), { rate: 26, r: 1.6, size: 0.08 }); },
    strike(m, { g, s, x, y, z, yaw, lines, point, sfx, shake }) {
      lines.forEach((a, i) => later(g, 0.02 * i, () => {
        lane(g, L, x, y, z, a, 1.2, s.l, s.w, { secs: 0.16, k: 0.4, tear: false });
        for (let k = 0; k < 3; k++) later(g, 0.03 + 0.05 * k, () => { const d = 2.6 + 2.7 * k; g.vfx.plume(x + sin(a) * d, y + 1.1, z + cos(a) * d, { color: [0xffffff, 0xf0e6d6, 0xd8ccc4], count: 4, spread: 0.7, out: 1.4, up: 0.4, size: 0.7, life: 0.7, grow: 1.9, alpha: 0.36, lift: 0, drag: 1.6 }); });
      }));
      const at = point(0.7, 1.3);
      edge(g, L, at.x, at.y, at.z, yaw, 2.6);
      sfx(1900, 0.24, 'sawtooth', 0.07, -1400);
      sfx(620, 0.4, 'triangle', 0.09, -300);
      shake(0.4);
    },
  },
  // Where she has curtsied; and it is not safe to be inside one of those, and here it is not safe to be anywhere else.
  fairyring: {
    stage(put, s, { m }) {
      const w = from(m);
      RINGED.forEach(([a, r, n, k], i) => {
        const late = 0.012 * (i % 5);
        const bud = 0.16 * clamp01((s + 1 - 0.02 * i) / 0.3);
        const up = s < late ? bud : bud + (1 - bud) * clamp01((s - late) / 0.1);
        const size = S * k * (up + 0.22 * sin(PI * clamp01((s - late) / 0.24))) * (1 - clamp01((s - 1.15 - 0.02 * (i % 7)) / 0.3));
        const [x, z] = [w.x + sin(a) * r, w.z + cos(a) * r];
        put(`t${i}`, TOADS[n], x, floorAt(m, x, z) - 0.02, z, { ry: a + i, rz: 0.1 * sin(i * 2), s: size * 0.9 });
      });
    },
    live(m, i) { if (i.at < 0) rise(m, L, i.point(0, 0.2), { rate: 24, r: 6, up: 1.4, size: 0.07 }); },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, CAP_LOOK, x, y, z, s.r0, s.r, { secs: 0.14, n: 14, k: 0.55 });
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; later(g, 0.02 * i, () => { scatter(g, x + sin(a) * 6.6, y + 0.3, z + cos(a) * 6.6, CAP_LOOK.chips, 7, 4, 0.12, 0.8, 9, 5); sfx(360 + 50 * i, 0.12, 'triangle', 0.05, 120); }); }
      g.vfx.ring(x, y + 0.14, z, { color: 0xffffff, r0: 1, r1: s.r0, life: 0.5, thick: 0.12 });
      thud(g, 64, 200, 0.18);
      shake(0.6);
    },
  },
  // Somebody has her hand. They go down the hall together.
  bridalwaltz: {
    live(m, i) {
      if (i.at > 0 && i.at < 0.7) for (const { R } of monsterEvents(m, 'train', 70)) { const a = R() * TAU; m.game.fx.emit(m.x + sin(a) * 1.5, m.y + 0.2 + 2.2 * R(), m.z + cos(a) * 1.5, cos(a) * 3, 0.5, -sin(a) * 3, PETALS[(R() * 3) | 0], 0.07 + 0.04 * R(), 0.9, 0.5); }
      else if (i.at < -0.2) for (const { R } of monsterEvents(m, 'partner', 30)) { const p = i.point(0.95, 0.3 + 1.5 * R(), (R() - 0.5) * 0.5); m.game.fx.emit(p.x, p.y, p.z, 0, 0.3, 0, [0xa4daff, 0xffffff, 0x6ab8ff][(R() * 3) | 0], 0.05, 0.6, 0); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 0.6, s.l, s.w, { secs: 0.5, k: 0.5, tear: false });
      for (let k = 0; k < 5; k++) later(g, 0.02 + 0.11 * k, () => {
        const d = 2 + 2.7 * k, o = (k % 2 ? 0.7 : -0.7), [px, pz] = [x + sin(yaw) * d + cos(yaw) * o, z + cos(yaw) * d - sin(yaw) * o];
        g.vfx.ring(px, y + 0.12, pz, { color: k % 2 ? 0xffffff : 0xe2402c, r0: 0.3, r1: 1.5, life: 0.4, thick: 0.14 });
        scatter(g, px, y + 0.5, pz, PETALS, 8, 3.4, 0.1, 0.9, 1, 3);
        sfx(1300 - 90 * k, 0.12, 'sawtooth', 0.05, -500);
      });
      three(g, 0, 294, 440);
      later(g, 0.6, () => three(g, 0, 262, 392));
      shake(0.5);
    },
  },
  // Over her shoulder. Whoever catches it is next.
  bouquet: {
    stage(put, s, { m, windS }) {
      const w = from(m), k0 = (windS || 1.45) / 1.45;
      const [go, apart] = [TOSS.goes * k0, TOSS.parts * k0];
      const spots = KIT.spots('bouquet', w.x, w.z, w.yaw);
      // (Her back was to them: it goes up from behind her head, and over.)
      const way = (k, up, far) => [w.x + sin(w.yaw) * far * k, m.y + 3.4 + up * k, w.z + cos(w.yaw) * far * k];
      if (s >= go && s < apart) { const [x, y, z] = way((s - go) / (apart - go), 2.4, 4); put('whole', BUNCH, x, y, z, { ry: w.yaw, rx: 9 * (s - go), s: S }); return; }
      const [ax, ay, az] = way(1, 2.4, 4);
      spots.forEach((q, i) => {
        const fy = floorAt(m, q.x, q.z);
        if (s >= apart && s < 0) { const k = (s - apart) / -apart; put(`p${i}`, SPRIG, ax + (q.x - ax) * k, ay + (fy + 0.3 - ay) * k * k, az + (q.z - az) * k, { ry: i * 2, rx: 7 * k + i, s: S * 1.15 }); }
        else if (s >= 0 && s < 1.5) put(`p${i}`, SPRIG, q.x, fy + 0.22, q.z, { ry: i * 2, rx: 0.5 * sin(i * 3), rz: 0.5 * cos(i * 2), s: S * 1.15 * clamp01((1.5 - s) / 0.3) });
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => {
        boom(g, CAP_LOOK, q.x, q.y, q.z, q.r, { k: 0.9, crack: false, light: 1.6 });
        g.vfx.plume(q.x, q.y + 0.3, q.z, { color: PETALS, count: 6, spread: 0.9, out: 1.6, up: 2, size: 0.6, life: 1.2, grow: 1.4, alpha: 0.5, lift: 0.3, drag: 1.5 });
        later(g, 0.014 * i, () => sfx(520 - 40 * i, 0.2, 'triangle', 0.09, -260));
      });
      shake(0.5);
    },
  },
};

/** And how far round she is. */
const body = fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...O, stage: moves[k].stage }])), dies: goesDown, gone: DONE.gone });
const turned = { ...body, pose: (p, info, m) => ({ ...body.pose(p, info, m), spin: m.bride?.spin || 0 }) };

export default makeGrand('amanita', {
  look: L,
  height: 2.7,
  rageText: 'THE MUSIC HAS STARTED',
  build: buildAmanita,
  body: turned,
  head: { fwd: 0.2, up: 1.75 },
  tones: { pirouette: [440, 0.7, 'triangle'], veilcut: [700, 0.7, 'triangle'], fairyring: [330, 1, 'triangle'], bridalwaltz: [294, 0.9, 'triangle'], bouquet: [520, 1, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, CAP_LOOK, i.point(0, 0.6), { rate: 14, r: 1.6, up: 1.8 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
