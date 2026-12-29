import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, gather, lane, later, rise, scatter, thud } from '../looks.js';
import { DONE, MOVES, buildVaelis, comesApart, goesOn, pointsMeet } from '../vaelis.js';
import { STAR, VAELIS_U, vaelisForm } from '../vaelisForm.js';

/**
 * Vaelis Twainblade, Keeper of the fourth hall of the Starfall Orrery (src/data/grandBosses.js): one elf in two halves
 * that never closed. One is the sun's and the other is the moon's, and each has a sword of its own. He fights as two
 * would who had practised it: what the one opens the other shuts. He crosses them, he goes by a hunter on both sides and is
 * standing behind them, he turns with both held out, he brings both down as one star and it breaks into halves, and he
 * throws them, because they come back.
 *
 * How the two of him stand and move and come apart is src/entities/grand/vaelis.js; here is what they do to the hall.
 */
const TYPE = 'twainblade';
const S = LOOKS.star, SUN = LOOKS.sun, MOON = LOOKS.moon;
const KIT = GRAND_KITS[TYPE].kit;
const { cos, max, min, sin, PI } = Math;
const clamp01 = (v) => max(0, min(1, v));
/** A side of him by its number: 1 the sun's (his weapon hand, +x of the model), -1 the moon's. */
const sideOf = (k) => (k > 0 ? SUN : MOON);
/** A place `out` to his weapon side of (x, z) and `ahead` of it. */
const beside = (x, z, yaw, ahead, out) => ({ x: x + sin(yaw) * ahead + cos(yaw) * out, z: z + cos(yaw) * ahead - sin(yaw) * out });

/* ------------------------------ what he sends into the hall ------------------------------ */

const _at = new Vector3();
let hung = null;
/** A joint to hang a piece of his on, for what is not on him: the same metal, but its own light. */
const piece = (at, id) => () => { const g = new Group(); (hung ||= hangForm(vaelisForm(), VAELIS_U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, at, id); return g; };
/** The star, in its halves: gold to one side of it and silver to the other; it faces along z, and is this many metres to its points. */
const [sunHalf, moonHalf] = [piece([0, 0, 0], 'starHalfR'), piece([0, 0, 0], 'starHalfL')];
const WIDE = STAR * VAELIS_U;
/** A sword let go of, about the middle of its length. */
const [dawn, dusk] = [piece([0, -14, 0], 'swordR'), piece([0, -14, 0], 'swordL')];
/** Where the attack was aimed when he began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** What each of his attacks does to it: `stage` for as long as it runs, `live` what comes off him, and `strike` as it lands. */
const moves = {
  // Both arms out wide, and shut: Dawn from the one side and Dusk from the other, through the same hunter at the same time.
  crosscut: {
    live(m, i) {
      if (i.at > -0.6 && i.at < -0.06) for (const k of [1, -1]) gather(m, sideOf(k), i.point(-0.2, 1.5, -k * 0.95), { rate: 14, r: 1.4, key: `cut${k}` });
    },
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.5, 0.85);
      // An X in the air: down from his right in gold and down from his left in silver.
      for (const k of [1, -1]) {
        const L = sideOf(k);
        g.vfx.slashArc(at.x, at.y, at.z, yaw, { radius: 5.4, thick: 2, sweep: 2.5, color: L.hue, hot: L.hi, tilt: k * 0.66, flip: -k, life: 0.3 });
        g.vfx.slashArc(at.x, at.y + 0.06, at.z, yaw, { radius: 5.2, thick: 0.6, sweep: 2.3, color: L.hi, hot: 0xffffff, tilt: k * 0.66, flip: -k, life: 0.22, delay: 0.03 });
        beam(g, L, point(1.6, 2.1, -k * 1.7), point(2.5, 0.12, k * 1.7), 0.42, 0.34);
        const f = beside(q.x, q.z, yaw, 0.6, -k * 1.5);
        scatter(g, f.x, q.y + 0.5, f.z, [L.hi, L.hue], 14, 5, 0.1, 0.7, 4, 3);
      }
      boom(g, S, q.x, q.y, q.z, q.r, { k: 0.6 });
      thud(g, 80, 700, 0.15);
      sfx(1300, 0.16, 'sawtooth', 0.05, -900);
      later(g, 0.05, () => sfx(1750, 0.16, 'sawtooth', 0.05, -1200));
      shake(0.42);
    },
  },
  // Down on his toes with both swords out behind him; then they are by, one on either side, and on the other side of whoever it was.
  passing: {
    live(m, i) {
      if (i.at < 0) for (const k of [1, -1]) rise(m, sideOf(k), i.point(-0.9, 0.5, -k * 0.5), { rate: 14, r: 0.5, up: 0.7, key: `run${k}` });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // Two lines run out beside each other, and what was between them is cut twice.
      for (const k of [1, -1]) {
        const L = sideOf(k), a = beside(x, z, yaw, 0, k * 0.85);
        lane(g, L, a.x, y, a.z, yaw, 0.6, s.l, s.w * 0.4, { secs: 0.34, k: 0.34, tear: k > 0 });
        for (let n = 1; n <= 4; n++) later(g, n * 0.075, () => {
          const q = beside(x, z, yaw, (s.l * n) / 4 - 1.4, 0);
          g.vfx.slashArc(q.x, y + 1.3, q.z, yaw, { radius: 2.5, thick: 0.9, sweep: 2.1, color: L.hue, hot: L.hi, tilt: k * 0.5, flip: -k, life: 0.2 });
        });
      }
      const end = beside(x, z, yaw, s.l, 0);
      later(g, 0.34, () => { g.vfx.ring(end.x, y + 0.15, end.z, { color: S.hue, r0: 0.4, r1: s.w, life: 0.4, thick: 0.3 }); sfx(1900, 0.5, 'triangle', 0.08, -200); });
      thud(g, 64, 900, 0.14);
      sfx(520, 0.4, 'sawtooth', 0.07, 900);
      shake(0.36);
    },
  },
  // Wound up tight with his arms round himself; then round, and round again, back to back, with both of them held out.
  twinwheel: {
    live(m, i) {
      if (i.at < 0) gather(m, S, i.point(0, 1.1), { rate: 24, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // A wheel of two rims, half of each: gold runs into silver and silver into gold.
      for (let n = 0; n < 4; n++) later(g, n * 0.11, () => {
        for (const k of [1, -1]) {
          const L = sideOf(k), a = yaw + (k > 0 ? 0 : PI) - n * 2.1;
          g.vfx.slashArc(x, y + 1.9 - n * 0.32, z, a, { radius: s.r * (0.72 + n * 0.09), thick: 1.7, sweep: 2.9, color: L.hue, hot: L.hi, flip: -1, life: 0.3 });
        }
        sfx(700 + n * 180, 0.14, 'sawtooth', 0.05, -300);
      });
      g.vfx.ring(x, y + 0.12, z, { color: S.hue, r0: 0.8, r1: s.r * 1.04, life: 0.5, thick: 0.26 });
      g.vfx.flash(x, y + 1.4, z, S.hi, 4, 0.3, 14);
      for (let n = 0; n < 10; n++) {
        const L = sideOf(n & 1 ? 1 : -1), a = yaw + (n / 10) * PI * 2;
        later(g, (n % 5) * 0.05, () => {
          scatter(g, x + sin(a) * s.r * 0.8, y + 0.5, z + cos(a) * s.r * 0.8, [L.hi, L.hue], 5, 3.4, 0.1, 0.7, 2, 2.4);
          g.vfx.prism(x + sin(a) * s.r * 0.86, y, z + cos(a) * s.r * 0.86, { w: 0.5, h: 2.2, color: L.hue, core: L.hi, rise: 0.05, hold: 0.08, fall: 0.3, taper: 0.2, alpha: 0.7, kind: 'light' });
        });
      }
      thud(g, 58, 420, 0.16);
      shake(0.45);
    },
  },
  // He goes up with the two swords together over his head and a star between them, and they come down with one in each half.
  bothhalves: {
    stage(put, s, { m, t, windS }) {
      const at = from(m), wrote = KIT.skills.bothhalves.wind, w = s < 0 ? (s * wrote) / windS : s;
      if (w < 0) {
        // It grows where the points meet, and goes over with them.
        const k = clamp01((w + 0.8) / 0.4);
        const v = pointsMeet(m, _at), big = m.baseScale || 1.75;
        const q = beside(m.x, m.z, m.yaw, v.z * big, v.x * big);
        for (const h of [1, -1]) put(`star${h}`, h > 0 ? sunHalf : moonHalf, q.x, m.y + v.y * big, q.z, { ry: m.yaw, rz: w * 2.4, s: (k * 1.5 * (1 + sin(t * 30) * 0.05)) / WIDE });
        return;
      }
      // And breaks: a half of it down each of the four lanes, gold and silver by turns.
      const k = clamp01(s / 0.34), far = 1 + (KIT.skills.bothhalves.l - 1.4) * (1 - (1 - k) ** 1.7), gone = clamp01((0.6 - s) / 0.22);
      KIT.lines('bothhalves', at.yaw).forEach((a, n) => {
        put(`half${n}`, n & 1 ? moonHalf : sunHalf, at.x + sin(a) * far, m.y + 1.3, at.z + cos(a) * far, { ry: a + PI / 2, rx: 0.55, rz: -s * 17, s: (1.4 * gone) / WIDE });
      });
    },
    live(m, i) {
      if (i.at < -0.6) for (const k of [1, -1]) gather(m, sideOf(k), i.point(0.55, 1.3, -k * 0.2), { rate: 16, r: 2, key: `join${k}` });
    },
    strike(m, { g, s, x, y, z, lines, shake }) {
      boom(g, S, x, y, z, 3, { k: 0.8, light: 6 });
      lines.forEach((a, n) => lane(g, n & 1 ? MOON : SUN, x, y, z, a, 1.2, s.l, s.w, { secs: 0.32, k: 0.42 }));
      thud(g, 46, 300, 0.22);
      chime(g, 880, 0.09, 4);
      shake(0.6);
    },
  },
  // Both of them back over his shoulders, and thrown: out along the two sides, across, and home up the middle.
  bladetoss: {
    stage(put, s, { m }) {
      const [off, home] = MOVES.bladetoss.throws;
      if (s <= off || s >= home) return;
      const at = from(m), k = KIT.skills.bladetoss;
      for (const h of [1, -1]) {
        // Out along its own side, and home up the middle by way of the far end.
        const out = s < 0.32, t = out ? s / 0.32 : (s - 0.32) / (home - 0.32);
        const far = out ? 1.6 + (k.l - 2) * (1 - (1 - t) ** 1.6) : k.l - 0.4 + (1.5 - k.l) * t ** 1.4;
        const a = at.yaw + h * k.spread * (out ? 1 : (1 - t) ** 2.2);
        // Round and round, flat, and into his hand grip first.
        const aside = out ? 0 : h * 0.9 * t ** 3;
        put(`thrown${h}`, h > 0 ? dawn : dusk, at.x + sin(a) * far + cos(at.yaw) * aside, m.y + 1.7 + sin(t * PI) * 0.25 + (out ? 0 : t * 0.6), at.z + cos(a) * far - sin(at.yaw) * aside, { rx: PI / 2 - 0.2, ry: -h * s * 34, s: m.baseScale || 1.75 });
      }
    },
    live(m, i) {
      if (i.at < 0) for (const k of [1, -1]) rise(m, sideOf(k), i.point(-0.35, 1.9, -k * 0.55), { rate: 12, r: 0.3, up: 0.8, key: `cock${k}` });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const [left, mid, right] = lines;
      for (const [a, L] of [[left, MOON], [right, SUN]]) {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.3, k: 0.3, tear: false });
        for (let n = 1; n <= 5; n++) later(g, n * 0.055, () => {
          const d = (s.l * n) / 5 - 1;
          g.vfx.slashArc(x + sin(a) * d, y + 1.4, z + cos(a) * d, a, { radius: 1.8, thick: 0.6, sweep: 4.4, color: L.hue, hot: L.hi, flip: L === SUN ? -1 : 1, life: 0.2 });
        });
      }
      later(g, 0.32, () => {
        lane(g, S, x + sin(mid) * s.l, y, z + cos(mid) * s.l, mid + PI, 0.4, s.l - 1.6, s.w, { secs: 0.28, k: 0.3, tear: false });
        sfx(620, 0.3, 'sawtooth', 0.05, 700);
      });
      later(g, MOVES.bladetoss.throws[1], () => { sfx(1500, 0.3, 'triangle', 0.09, -100); sfx(1130, 0.3, 'triangle', 0.07, -80); });
      thud(g, 90, 640, 0.12);
      sfx(480, 0.34, 'sawtooth', 0.07, 800);
      shake(0.3);
    },
  },
};

/** His attacks as he makes them, and with what they bring into the hall. */
const all = Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, { ...o, stage: moves[k].stage }]));

export default makeGrand(TYPE, {
  look: S,
  height: 2.4,
  rageText: 'THE TWO HALVES AGREE ON YOU',
  pal: { arc: { color: SUN.hue, hot: S.hi } },
  build: buildVaelis,
  body: carvedBody({ moves: all, goes: goesOn, dies: comesApart, gone: DONE.gone }),
  tones: { crosscut: [420, 0.4, 'triangle'], passing: [260, 0.5, 'sawtooth'], twinwheel: [330, 0.6, 'triangle'], bothhalves: [520, 0.9, 'triangle'], bladetoss: [380, 0.5, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Warm on the one side of him and cold on the other, always.
    for (const k of [1, -1]) rise(m, sideOf(k), i.point(0, 0.3, -k * 0.4), { rate: i.enraged ? 11 : 3, r: 0.4, up: 0.9, key: `side${k}` });
    if (i.enraged) rise(m, S, i.point(0.1, 0.9), { rate: 10, r: 0.15, up: 1.8, key: 'seam' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
