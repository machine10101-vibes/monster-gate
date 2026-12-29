import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildSeretha, looksUp } from '../seretha.js';
import { ARROW, SERETHA_U, serethaForm } from '../serethaForm.js';

/**
 * Seretha Farshot, the star archer of the Starfall Orrery (src/data/grandBosses.js). She shot at the stars while they
 * moved, and when the sky stopped she went on shooting. Three at once off a bow laid flat; one, a very long way; a
 * handful straight up, that come down where one is about to be. Whoever gets close is left with the place she was
 * standing, and an arrow in it; and an arrow stood in the floor runs out six ways to hold what it finds.
 *
 * What of that is hers, and how she stands and falls, is src/entities/grand/seretha.js; here is what it does to the hall.
 */
const TYPE = 'stararcher';
const L = LOOKS.star;
const KIT = GRAND_KITS[TYPE].kit;
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ------------------------------ what she sends into the hall ------------------------------ */

let hung = null;
/** A joint to hang her pieces on, for what is not on her: the same silver, but its own light. */
const piece = (parent, at, id) => (hung ||= hangForm(serethaForm(), SERETHA_U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(parent, at, id);
/** One of her arrows in flight, its point at the origin and along +z, with the light it leaves behind it: a comet. */
function comet() {
  const g = new Group();
  piece(g, [0, 0, -ARROW], 'arrow');
  piece(g, [0, 0, -3], 'wake');
  return g;
}
/** A star on the floor where a thread of the pinning ends, flat, 1 m to its points. */
function pinStar() {
  const g = new Group();
  piece(g, [0, 0, 0], 'mark');
  return g;
}
/** Where the attack was aimed when she began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** What each of her attacks does to it: `stage` for as long as it runs, `live` what comes off her, and `strike` as it lands. */
const moves = {
  // The bow laid flat, low, and three on the string together.
  threestars: {
    stage(put, at, { m }) {
      if (at < 0 || at > 0.42) return;
      const w = from(m), s = KIT.skills.threestars;
      KIT.lines('threestars', w.yaw).forEach((yaw, j) => {
        const d = Math.min(s.l, 1.6 + at * 62), [sn, cs] = [Math.sin(yaw), Math.cos(yaw)];
        put(`three${j}`, comet, w.x + sn * d, m.y + lerp(1.7, 0.9, d / s.l), w.z + cs * d, { ry: yaw, rx: 0.05, rz: at * 20 + j, s: 1.7 * clamp01((0.42 - at) * 10), sz: Math.min(1, d / 5) });
      });
    },
    live(m, i) {
      if (i.at > -0.6 && i.at < -0.03) for (let j = -1; j < 2; j++) gather(m, L, i.point(1.12, 0.98, -0.18 + j * 0.2), { rate: 14, r: 0.9, size: 0.09, key: `three${j}` });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const a = point(1.04, 0.97, -0.1);
      g.vfx.flash(a.x, a.y, a.z, L.hue, 5, 0.22, 12);
      for (const w of lines) {
        const [sn, cs] = [Math.sin(w), Math.cos(w)], far = { x: x + sn * s.l, y: y + 0.8, z: z + cs * s.l };
        beam(g, L, a, far, 0.7, 0.34);
        g.vfx.streak({ x: x + sn * 1.6, y: y + 0.12, z: z + cs * 1.6 }, { x: far.x, y: y + 0.12, z: far.z }, { color: L.hue, width: s.w * 0.8, life: 0.4, flat: true });
        for (let k = 1; k <= 5; k++) later(g, k * 0.05, () => scatter(g, x + sn * (s.l * k) / 5, y + 1, z + cs * (s.l * k) / 5, [L.hi, L.hue, L.deep], 7, 2.8, 0.1, 0.7, 2, 1.4));
        later(g, 0.28, () => {
          g.vfx.ring(far.x, y + 0.7, far.z, { color: L.hue, axis: { x: sn, y: 0, z: cs }, r0: 0.2, r1: 1.5, life: 0.36, thick: 0.18 });
          g.vfx.prism(far.x, y, far.z, { w: 0.5, h: 2.4, color: L.hue, core: 0xffffff, rise: 0.04, hold: 0.1, fall: 0.3, taper: 0.1, alpha: 0.8, kind: 'light' });
        });
      }
      for (let k = 0; k < 3; k++) later(g, k * 0.03, () => { tone(g, 150 + k * 40, 0.24, 'triangle', 0.14, -60); sfx(1320 + k * 260, 0.3, 'sine', 0.07, -500); });
      shake(0.3);
    },
  },
  // One, a very long way.
  farshot: {
    stage(put, at, { m }) {
      if (at < 0 || at > 0.4) return;
      const w = from(m), s = KIT.skills.farshot, d = Math.min(s.l, 2 + at * 104), [sn, cs] = [Math.sin(w.yaw), Math.cos(w.yaw)];
      put('far', comet, w.x + sn * d, m.y + lerp(2.65, 1.2, d / s.l), w.z + cs * d, { ry: w.yaw, rx: 0.05, rz: at * 26, s: 3.2 * clamp01((0.4 - at) * 8), sz: Math.min(1, d / 9) });
    },
    live(m, i) {
      if (i.at < -0.04 && i.at > -0.9) gather(m, L, i.point(0.94, 1.55, 0.16), { rate: 44, r: 2.4, size: 0.12 });
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const a = point(0.98, 1.55, 0.16), [sn, cs] = [Math.sin(yaw), Math.cos(yaw)], far = { x: x + sn * s.l, y: y + 1.1, z: z + cs * s.l };
      beam(g, L, a, far, 1.5, 0.5);
      later(g, 0.08, () => beam(g, L, a, far, 0.8, 0.5));
      g.vfx.flash(a.x, a.y, a.z, L.hue, 7, 0.3, 16);
      lane(g, L, x, y, z, yaw, 1.8, s.l, s.w, { secs: 0.2, k: 0.5 });
      // The air it goes through closes behind it in rings.
      for (let k = 1; k <= 6; k++) later(g, k * 0.034, () => { const d = (s.l * k) / 6; g.vfx.ring(x + sn * d, y + 1.3, z + cs * d, { color: k & 1 ? L.hi : L.hue, axis: { x: sn, y: 0, z: cs }, r0: 0.3, r1: s.w * (0.6 + k * 0.05), life: 0.4, thick: 0.14 }); });
      later(g, 0.2, () => boom(g, L, far.x, y, far.z, 1.9, { k: 0.7, light: 4 }));
      tone(g, 96, 0.6, 'triangle', 0.24, -50);
      thud(g, 60, 420, 0.14);
      later(g, 0.03, () => sfx(1980, 0.7, 'sine', 0.1, -1500));
      shake(0.6);
    },
  },
  // Straight up, a handful; she has her back half turned by the time they come down.
  starfall: {
    stage(put, at, { m }) {
      const w = from(m);
      if (at > -0.56 && at < -0.26) {
        // Going up, all of them, in a sheaf.
        for (let j = 0; j < 7; j++) {
          const u = (at + 0.56) / 0.3, a = (j / 7) * TAU, d = 0.3 + u * 1.6;
          put(`up${j}`, comet, w.x + Math.sin(w.yaw) * 0.6 + Math.sin(a) * d, m.y + 4 + u * 13, w.z + Math.cos(w.yaw) * 0.6 + Math.cos(a) * d, { rx: -Math.PI / 2 + 0.1 * Math.cos(a), ry: 0, s: 1.2, sz: 0.6 });
        }
      }
      if (at > -0.36 && at < 0.5) KIT.spots('starfall', w.x, w.z, w.yaw).forEach((q, j) => {
        const u = clamp01((at + 0.36 - j * 0.014) / (0.36 - j * 0.014)), h = lerp(16, 1.5, u);
        const lean = 0.22, sn = Math.sin(w.yaw), cs = Math.cos(w.yaw);
        put(`fall${j}`, comet, q.x + sn * -lean * (h - 1.5), m.y + h, q.z + cs * -lean * (h - 1.5), { rx: Math.PI / 2 - lean, ry: w.yaw, s: 2 * clamp01((0.5 - at) * 6), sz: at > 0 ? Math.max(0.24, 1 - at * 8) : 1 });
      });
    },
    live(m, i) {
      if (i.at < -0.56) gather(m, L, i.point(0.28, 2.34, -0.13), { rate: 30, r: 1.6 });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.022, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.55, light: i < 2 ? 4 : 0 });
        g.vfx.prism(q.x, q.y, q.z, { w: 0.5, h: 4.4, color: L.hue, core: 0xffffff, rise: 0.03, hold: 0.12, fall: 0.46, taper: 0.06, alpha: 0.8, kind: 'light' });
        sfx(1500 + (i % 4) * 220, 0.3, 'sine', 0.06, -900);
      }));
      thud(g, 58, 520, 0.18);
      chime(g, 990, 0.08, 4);
      shake(0.5);
    },
  },
  // Down like a cat, and up, and back over the lot of them; the arrow goes in where she was.
  vault: {
    stage(put, at, { m }) {
      if (at < -0.03 || at > 0.62) return;
      const w = from(m), u = clamp01((at + 0.03) / 0.05), h = lerp(2.4, 1.5, u);
      put('stuck', comet, w.x + Math.sin(w.yaw) * lerp(0.9, 0.2, u), m.y + h, w.z + Math.cos(w.yaw) * lerp(0.9, 0.2, u), { rx: Math.PI / 2 + 0.3, ry: w.yaw, s: 2 * clamp01((0.62 - at) * 6), sz: at > 0.04 ? Math.max(0.24, 1 - (at - 0.04) * 8) : 1 });
    },
    live(m, i) {
      if (i.at < 0) rise(m, L, i.point(0, 0.1), { rate: 34, r: 1.2, up: 1.2 });
      else if (i.at < 0.5) rise(m, L, i.point(0, 0.6), { rate: 40, r: 0.5, up: -0.6, key: 'wake' });
    },
    strike(m, { g, x, y, z, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: 6 });
      g.vfx.prism(x, y, z, { w: 1, h: 5, color: L.hue, core: 0xffffff, rise: 0.03, hold: 0.12, fall: 0.4, taper: 0.06, alpha: 0.85, kind: 'light' });
      // Eight points to the star it goes off in, along the floor.
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU, d = q.r * (k & 1 ? 0.6 : 0.98);
        g.vfx.streak({ x: q.x, y: q.y + 0.14, z: q.z }, { x: q.x + Math.sin(a) * d, y: q.y + 0.14, z: q.z + Math.cos(a) * d }, { color: L.hi, width: 0.9, life: 0.44, flat: true });
      }
      g.vfx.plume(x, y + 0.1, z, { color: [L.dust, 0x8a96c0], count: 10, ring: true, spread: 1.2, out: 4.6, up: 0.7, size: 0.7, life: 0.8, grow: 2, alpha: 0.5 });
      thud(g, 62, 240, 0.2);
      tone(g, 130, 0.3, 'triangle', 0.18, -40);
      sfx(1760, 0.5, 'sine', 0.09, -1200);
      shake(0.5);
    },
  },
  // One in her hand, held up for the light to find; then down on a knee and into the floor with it, and it goes six ways.
  pinning: {
    stage(put, at, { m }) {
      if (at < 0.02 || at > 0.6) return;
      const w = from(m), s = KIT.skills.pinning;
      KIT.lines('pinning', w.yaw).forEach((yaw, j) => {
        const u = clamp01((at - 0.02) / 0.14), k = clamp01((0.6 - at) * 6), d = s.l * u;
        put(`pin${j}`, pinStar, w.x + Math.sin(yaw) * d, m.y + 0.12, w.z + Math.cos(yaw) * d, { ry: at * 2.4 + yaw, s: 1.15 * k * (0.3 + 0.7 * u) });
      });
    },
    live(m, i) {
      if (i.at < -0.04) gather(m, L, i.point(0.04, 2.4, 0.3), { rate: 34, r: 1.8 });
      else if (i.at > 0) rise(m, L, i.point(0.56, 0.1, 0.06), { rate: 30, r: 0.5, up: 2.6 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const c = point(0.56, 0, 0.06);
      boom(g, L, c.x, y, c.z, 1.6, { k: 0.5, light: 5 });
      lines.forEach((a, i) => {
        const [sn, cs] = [Math.sin(a), Math.cos(a)], far = { x: x + sn * s.l, y: y + 0.16, z: z + cs * s.l };
        for (const [w, col, life] of [[s.w * 0.9, L.deep, 0.62], [0.6, L.hi, 0.56]]) g.vfx.streak({ x: x + sn * 0.6, y: y + 0.16, z: z + cs * 0.6 }, far, { color: col, width: w, life, flat: true });
        lane(g, L, x, y, z, a, 1.6, s.l, s.w, { secs: 0.16, k: 0.26, tear: false, streak: false, step: 3.2 });
        later(g, 0.15, () => { g.vfx.ring(far.x, y + 0.14, far.z, { color: L.hue, r0: 0.2, r1: 1.5, life: 0.5, thick: 0.2 }); sfx(1100 + i * 130, 0.24, 'triangle', 0.05, -200); });
      });
      thud(g, 58, 300, 0.2);
      chime(g, 740, 0.11, 4);
      shake(0.5);
    },
  },
};

/** Her attacks as she makes them, and with what they bring into the hall. */
const all = Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, { ...o, stage: moves[k].stage }]));

export default makeGrand(TYPE, {
  look: L,
  height: 2.5,
  rageText: 'LET US SEE HOW FAR YOU GET',
  build: buildSeretha,
  body: fighterBody({ moves: all, dies: looksUp, gone: DONE.gone }),
  tones: { threestars: [660, 0.4, 'triangle'], farshot: [220, 0.9, 'triangle'], starfall: [880, 0.6, 'sine'], vault: [330, 0.3, 'triangle'], pinning: [494, 0.7, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // What comes loose at the shoulders of the cloak, and goes out at the hem.
    rise(m, L, i.point(-0.34, 1.3, 0.1), { rate: i.enraged ? 16 : 6, r: 0.4, up: -1.5, size: 0.08, life: 0.9, g: 0.4, key: 'cloak' });
    if (i.enraged) rise(m, L, i.point(0, 0.15), { rate: 16, r: 1.1, up: 2.2, key: 'rage' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
