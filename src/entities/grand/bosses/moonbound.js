import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildLupharr, sets } from '../lupharr.js';
import { LUPHARR_U as U, MOON_R, lupharrForm } from '../lupharrForm.js';

/**
 * Lupharr, the Moonbound, who was master of the hunt at Castle Sangrave (src/data/grandBosses.js). He rakes with both
 * hands; he crosses the hall in one leap and comes down claws first; he puts his head back and howls, and nobody near
 * him keeps their feet; when he is hurt he forgets himself and tears at everything in front of him; and he has the end
 * of a silver chain on his wrist, which he lets out and swings. The safe place is under it.
 */
const L = LOOKS.moon;
const SILVER = LOOKS.silver;
const KIT = GRAND_KITS.moonbound.kit;
/** What a howl is made of: the moon's own colours, and nothing you can hit. */
const HOWL = { ...L, stuff: 'sound' };
const { cos, max, min, sin, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => max(0, min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);

/** The carved pieces that are the hall's and not his, each once. */
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(lupharrForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const [moon, gash] = ['moon', 'gash'].map(piece);
/** Where the attack was aimed when he began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** How long the light stays in what his claws did to the floor. */
const HEALS = [0.5, 1.05];
const LONG = 24 * U;
/** Four claws' worth of floor, torn from (x, z) on along `yaw`, `long` metres of it, `at` seconds after they went in. */
function tears(m, put, key, x, z, yaw, at, long, { quick = 0.09, wide = 2.6 } = {}) {
  const k = clamp01(at / quick) * (1 - 0.001);
  if (k <= 0 || at > HEALS[1]) return;
  const goes = 1 - smooth(clamp01((at - HEALS[0]) / (HEALS[1] - HEALS[0])));
  put(key, gash, x, m.game.world.heightAt(x, z) + 0.03, z, { ry: yaw, sx: wide * goes, sy: 1.4, sz: (long / LONG) * k });
}

const moves = {
  // The right hand comes down across, and the left after it: a cross as wide as a cart.
  rake: {
    stage(put, at, { m }) {
      const w = from(m), s = KIT.skills.rake;
      const [x, z] = [w.x + sin(w.yaw) * s.off, w.z + cos(w.yaw) * s.off];
      [[0.66, 0], [-0.66, 0.15]].forEach(([turn, when], j) => tears(m, put, `gash${j}`, x - sin(w.yaw + turn) * s.r * 0.86, z - cos(w.yaw + turn) * s.r * 0.86, w.yaw + turn, at - when, s.r * 1.72));
    },
    strike(m, { g, y, yaw, marks: [q], shake }) {
      const [s, c] = [sin(yaw), cos(yaw)];
      const cut = (side) => g.vfx.slashArc(q.x - s * 2.6, y + 2, q.z - c * 2.6, yaw, { radius: 4.6, thick: 1.7, sweep: 2.1, color: L.hue, hot: L.hi, tilt: side * 0.55, flip: side, life: 0.24 });
      cut(1);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.5 });
      later(g, 0.15, () => { cut(-1); tone(g, 420, 0.14, 'sawtooth', 0.08, -300); shake(0.3); });
      thud(g, 62, 380, 0.17);
      shake(0.4);
    },
  },
  // Down on all fours; and then he is where you were standing.
  moonleap: {
    stage(put, at, { m }) {
      const w = from(m), s = KIT.skills.moonleap;
      const [x, z] = [w.x + sin(w.yaw) * s.off, w.z + cos(w.yaw) * s.off];
      [-0.34, 0.34].forEach((a, j) => { const side = j ? 1 : -1; tears(m, put, `gash${j}`, x + cos(w.yaw) * side * 1 - sin(w.yaw) * 1.4, z - sin(w.yaw) * side * 1 - cos(w.yaw) * 1.4, w.yaw + a, at, s.r * 1.16, { quick: 0.14 }); });
    },
    live(m, i) {
      if (i.at < -0.44) gather(m, L, i.point(0.2, 0.9), { rate: 18, r: 3 });
    },
    strike(m, { g, marks: [q], shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      later(g, 0.07, () => g.vfx.ring(q.x, q.y + 0.4, q.z, { color: L.hi, r0: 1, r1: q.r * 1.25, life: 0.4, thick: 0.12 }));
      thud(g, 38, 120, 0.26);
      shake(0.75);
    },
  },
  // He bows down over it, and then his head goes back; and there she is.
  howl: {
    stage(put, at, { m, t }) {
      const w = from(m);
      const k = smooth(clamp01((at + 0.95) / 0.95)) * (1 - smooth(clamp01((at - 0.75) / 0.6)));
      if (k <= 0) return;
      // Behind him, and up over him as he goes down; and she sets there. Whoever is at his back can still see him under her.
      const [x, z] = [w.x - sin(w.yaw) * 3.4, w.z - cos(w.yaw) * 3.4];
      const r = 2.6 * (1 + 0.02 * sin(t * 2.6) * clamp01(at * 8));
      put('moon', moon, x, m.y + lerp(0.9, 5.7, k), z, { ry: w.yaw, rz: 0.24, s: (r / (MOON_R * U)) * lerp(0.12, 1, k) });
    },
    live(m, i) {
      if (i.at < 0) gather(m, L, i.point(0.3, 1.2), { rate: 24, r: 3.4 });
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      boom(g, HOWL, x, y, z, s.r, { k: 0.8 });
      const h = point(0.3, 2.3);
      for (let i = 0; i < 5; i++) g.vfx.ring(h.x, h.y - i * 0.3, h.z, { color: i % 2 ? L.hi : L.hue, r0: 0.6, r1: s.r * (0.7 + i * 0.08), life: 0.55 + i * 0.05, delay: i * 0.13, thick: 0.12, gain: 0.9 });
      // Whatever is loose on the floor goes out with it.
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + x;
        g.vfx.streak({ x: x + sin(a) * 2, y: y + 0.4, z: z + cos(a) * 2 }, { x: x + sin(a) * s.r, y: y + 0.3, z: z + cos(a) * s.r }, { color: i % 2 ? L.hue : L.hi, width: 0.3, life: 0.36 });
      }
      later(g, 0.16, () => scatter(g, x, y + 0.4, z, [L.hue, L.deep, L.dust], 26, 11, 0.1, 0.8, 3, 2));
      sfx(310, 1.3, 'triangle', 0.2, 150);
      sfx(466, 1.1, 'triangle', 0.12, 190);
      later(g, 0.3, () => sfx(622, 0.9, 'triangle', 0.08, -200));
      shake(0.5);
    },
  },
  // One, the other, one again, and then his teeth: he comes on a pace with each.
  frenzy: {
    stage(put, at, { m }) {
      const w = from(m), s = KIT.skills.frenzy;
      KIT.lines('frenzy', w.yaw).forEach((a, j) => tears(m, put, `gash${j}`, w.x + sin(a) * 1.6, w.z + cos(a) * 1.6, a, at - [0, 0.18, 0.36][j], s.l - 2, { quick: 0.14, wide: 2.2 }));
    },
    strike(m, { g, s, x, y, z, yaw, lines, shake }) {
      lines.forEach((a, k) => {
        const t = [0, 0.18, 0.36][k];
        const side = k % 2 ? -1 : 1;
        later(g, t, () => {
          lane(g, L, x, y, z, a, 0.8, s.l, s.w, { secs: 0.14, k: 0.36, streak: false });
          beam(g, L, { x: x + sin(a), y: y + 1.5, z: z + cos(a) }, { x: x + sin(a) * s.l, y: y + 0.3, z: z + cos(a) * s.l }, 0.4, 0.22);
          for (const d of [2.4, 5.6]) g.vfx.slashArc(x + sin(a) * d, y + 1.7, z + cos(a) * d, a, { radius: 2.8, thick: 1.2, sweep: 2, color: L.hue, hot: L.hi, tilt: side * 0.5, flip: side, life: 0.2 });
          thud(g, 70 + k * 12, 360 + k * 60, 0.13);
          shake(0.3);
        });
      });
      later(g, 0.58, () => {
        const h = { x: x + sin(yaw) * 5, z: z + cos(yaw) * 5 };
        scatter(g, h.x, y + 2, h.z, [L.hi, L.hue], 14, 5, 0.09, 0.4, 6, 1);
        tone(g, 90, 0.16, 'square', 0.16, -40);
      });
    },
  },
  // Round his head, and round, and more of it each time: then he lets it out as far as it goes.
  brokenchain: {
    live(m, i) {
      if (i.at > -0.72 && i.at < 0.4) for (const { R } of monsterEvents(m, 'glints', 26)) { const [a, d] = [R() * TAU, i.at < 0 ? 2 + R() * 2.4 : 4 + R() * 5]; m.game.fx.emit(m.x + sin(a) * d, m.y + (i.at < 0 ? 4.6 : 1.5) + R() * 0.4, m.z + cos(a) * d, 0, 0.4, 0, R() < 0.5 ? SILVER.hi : L.hi, 0.07 + R() * 0.05, 0.4, 0); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, SILVER, x, y, z, s.r0, s.r, { secs: 0.18, n: 12, k: 0.55 });
      for (let i = 0; i < 4; i++) later(g, i * 0.08, () => edge(g, i % 2 ? L : SILVER, x, y + 0.9 + i * 0.12, z, yaw + 1.2 - i * 1.5, s.r * (0.72 + i * 0.08), { sweep: 2.2, thick: 2.2, life: 0.26 }));
      sfx(720, 0.5, 'triangle', 0.14, 500);
      sfx(1460, 0.7, 'triangle', 0.08, -700);
      thud(g, 58, 520, 0.18);
      shake(0.5);
    },
  },
};

export default makeGrand('moonbound', {
  look: L,
  height: 2.35,
  rageText: 'THE MOON IS THROUGH THE WINDOW',
  flare: [0.08, 0.11, 0.2],
  build: buildLupharr,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: sets, gone: DONE.gone }),
  tones: { rake: [150, 0.4, 'sawtooth'], moonleap: [84, 0.7, 'sawtooth'], howl: [196, 1.0, 'triangle'], frenzy: [118, 0.7, 'sawtooth'], brokenchain: [560, 0.9, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The light he is bound to comes off him in motes.
    rise(m, L, i.point(-0.15, 1.6), { rate: i.enraged ? 20 : 6, r: 1.1, up: 0.9, size: 0.09, life: 1.1 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
