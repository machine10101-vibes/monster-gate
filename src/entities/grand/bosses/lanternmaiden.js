import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { O } from '../orreryKit.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildMaiden, goesOut } from '../maiden.js';
import { MAIDEN_U, maidenForm } from '../maidenForm.js';

/**
 * Ilvane, the Lantern Maiden: the first Keeper of the Starfall Orrery, at the head of its stair with the lamps still lit
 * (src/data/grandBosses.js). She has good manners and says good evening. She snuffs what comes close, as one puts a hand
 * over a wick; she sends the moths out of her sleeve; she reaches up for a chain nobody else can see and the lamps come
 * down; she kneels, and the light goes out from her in a ring; and she lowers her staff and shows one the way out.
 *
 * What of that is hers, and how she stands and falls, is src/entities/grand/maiden.js; here is what it does to the hall.
 */
const TYPE = 'lanternmaiden';
const L = LOOKS.lamp;
const DARK = LOOKS.night;
const KIT = GRAND_KITS[TYPE].kit;
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/* ------------------------------ what she brings into the hall ------------------------------ */

let hung = null;
/** A joint to hang her pieces on, for what is not on her: the same glass and the same brass, but its own light. */
const piece = (parent, at, id) => (hung ||= hangForm(maidenForm(), MAIDEN_U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(parent, at, id);
/** A moth, facing +z, its wings two groups that beat about its back: `children[0]` and `children[1]`. */
function moth() {
  const g = new Group();
  piece(g, [0, 0, 0], 'flitR');
  piece(g, [0, 0, 0], 'flitL');
  return g;
}
/** How a moth's wings stand, `beat` turns into its stroke. */
const flap = (o, beat) => {
  const a = Math.sin(beat * TAU) * 0.85 + 0.25;
  o.children[0].rotation.z = a;
  o.children[1].rotation.z = -a;
};
/** One of the hall's lamps, as they hang over it: hers, with a length of chain still on it. */
function hallLamp() {
  const g = new Group();
  piece(g, [0, 0, 0], 'lamp');
  for (let i = 0; i < 6; i++) piece(g, [0, i * 1.3 + 1, 0], 'link').scale.set(2, 1.3, 2);
  return g;
}

/** Where a moth is, `u` of the way down its lane: it does not fly straight. */
const waver = (u, j) => Math.sin(u * 8 + j * 2.1) * 0.42 * Math.min(1, u * 5);

/** What each of her attacks does to it: `stage` for as long as it runs, `live` what comes off her, and `strike` as it lands. */
const moves = {
  // She brings the lamp in under her hand, bows over it, and it is out: then both arms go wide and low, as in a curtsy.
  snuff: {
    live(m, i) {
      if (i.at < -0.1) gather(m, L, i.point(0.62, 1.86), { rate: 30, r: 3.4 });
    },
    strike(m, { g, x, y, z, yaw, marks: [q], point, sfx, shake }) {
      const lamp = point(0.62, 1.86);
      // All the light there was comes in to her hand; then the dark goes out, and it has an edge to it.
      g.vfx.ring(lamp.x, lamp.y, lamp.z, { color: L.hi, r0: q.r * 0.7, r1: 0.3, life: 0.16, thick: 0.2 });
      for (let k = 0; k < 3; k++) g.vfx.ring(x, y + 0.14 + k * 0.5, z, { color: k ? DARK.hue : 0xb8c8ff, r0: 0.5, r1: q.r * (1.04 - k * 0.12), life: 0.44 + k * 0.08, thick: 0.34 - k * 0.08, delay: 0.05 });
      g.vfx.scorch(q.x, q.z, q.r * 0.94, 0x070a18, 0.62, 2.6);
      g.vfx.flash(lamp.x, lamp.y, lamp.z, L.hue, 3, 0.12, 9);
      // What a wick does when it is put out.
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU + 0.4;
        g.vfx.plume(x + Math.sin(a) * q.r * 0.62, y + 0.1, z + Math.cos(a) * q.r * 0.62, { color: [0x0e1430, 0x1c2650, 0x3a4a80], count: 5, spread: 0.6, out: 0.7, up: 3.8, size: 0.62, life: 1.4, grow: 2.1, alpha: 0.66, lift: 1.8 });
      }
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU + yaw;
        g.vfx.streak({ x: x + Math.sin(a) * 0.5, y: y + 1.2, z: z + Math.cos(a) * 0.5 }, { x: x + Math.sin(a + 0.24) * q.r * 0.96, y: y + 0.12, z: z + Math.cos(a + 0.24) * q.r * 0.96 }, { color: DARK.hue, width: 0.7, life: 0.34 });
      }
      scatter(g, lamp.x, lamp.y, lamp.z, [L.hi, L.hue, DARK.hue], 26, 6.4, 0.1, 0.6, 1, 1.2);
      thud(g, 48, 118, 0.18);
      sfx(620, 0.4, 'sine', 0.12, -520);
      shake(0.4);
    },
  },
  // The left sleeve goes back like a wing, and comes through open; what was asleep in it goes down the hall three ways.
  moths: {
    stage(put, at, { m, windS }) {
      const from = m.windAt || m, s = KIT.skills.moths;
      const [sn, cs] = [Math.sin(from.yaw), Math.cos(from.yaw)];
      const near = (ahead, up, right) => [from.x + sn * ahead - cs * right, m.y + up, from.z + cs * ahead + sn * right];
      const lanes = KIT.lines('moths', from.yaw);
      for (let j = 0; j < 12; j++) {
        const u = (at - 0.02 - (j >> 2) * 0.07 - (j % 3) * 0.03) / 0.56;
        if (at < 0.02) {
          // They come awake about her sleeve.
          const k = clamp01((at + windS * 0.8 - j * 0.03) / 0.35), a = at * 5 + j * 2.4, d = 0.5 + (j % 4) * 0.28;
          const w = clamp01((at + 0.12) / 0.14);
          const [x, y, z] = near(lerp(-1, 1.5, w) + Math.sin(a) * d, 2.1 + Math.cos(a * 0.8 + j) * 0.7, lerp(1.1, 0.2, w) + Math.cos(a) * d);
          const o = put(`moth${j}`, moth, x, y, z, { ry: a + 1.6, rx: -0.3, s: 1.5 * k });
          if (o) flap(o, at * 5 + j * 0.37);
          continue;
        }
        const v = clamp01(u), yaw = lanes[j % lanes.length], d = lerp(1.2, s.l, v), off = waver(v, j) * s.w * 0.6 + ((j >> 2) - 1) * 0.42;
        const [ls, lc] = [Math.sin(yaw), Math.cos(yaw)];
        const o = put(`moth${j}`, moth, from.x + ls * d - lc * off, m.y + 1.5 + Math.sin(v * 7 + j) * 0.45, from.z + lc * d + ls * off, { ry: yaw + Math.cos(v * 8 + j * 2.1) * 0.3, rx: -0.12, rz: Math.sin(v * 6 + j) * 0.3, s: 2.6 * clamp01((1.12 - u) * 5) });
        if (o) flap(o, at * 7 + j * 0.37);
      }
    },
    live(m, i) {
      if (i.at < 0) rise(m, L, i.point(-0.6, 0.9, 0.58), { rate: 24, r: 0.9, up: 1.8 });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.95, 1.42, 0.1);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue, 0xf4efe2], 22, 5, 0.12, 0.7, 0.6, 1.4);
      for (const a of lines) {
        const [sn, cs] = [Math.sin(a), Math.cos(a)];
        g.vfx.streak({ x: x + sn * 1.2, y: y + 0.14, z: z + cs * 1.2 }, { x: x + sn * s.l, y: y + 0.14, z: z + cs * s.l }, { color: L.deep, width: s.w * 0.9, life: 0.7, flat: true });
        // Dust off their wings, all the way down, and the floor lit where they have been.
        for (let k = 1; k <= 8; k++) later(g, 0.02 + k * 0.066, () => {
          const d = (s.l * k) / 8 - 0.4, px = x + sn * d, pz = z + cs * d;
          g.vfx.ring(px, y + 0.1, pz, { color: k & 1 ? L.hue : L.hi, r0: 0.3, r1: s.w * 0.56, life: 0.4, thick: 0.16 });
          scatter(g, px, y + 1.4, pz, [L.hi, L.hue, 0xf4efe2], 7, 2.2, 0.1, 1.0, 1.6, 0.4);
          g.vfx.plume(px, y + 1.2, pz, { color: [0xbcd8ff, L.hue], count: 2, spread: 0.7, out: 0.6, up: 0.2, size: 0.42, life: 0.8, grow: 1.6, alpha: 0.3, lift: -0.4 });
        });
      }
      chime(g, 880, 0.1, 4);
      for (let k = 0; k < 5; k++) later(g, k * 0.09, () => sfx(190 + k * 12, 0.08, 'triangle', 0.09, -60));
      shake(0.25);
    },
  },
  // Up on her toes with one hand, for the chain; she pulls, the staff goes up as the hand comes down, and it is all over the floor.
  lampfall: {
    stage(put, at, { m }) {
      if (at > 0.02) return;
      const from = m.windAt || m;
      KIT.spots('lampfall', from.x, from.z, from.yaw).forEach((q, j) => {
        // They light up in the roof one by one, and hang there until she pulls.
        const k = clamp01((at + 1.02 - j * 0.05) / 0.22), u = clamp01((at + 0.4) / 0.4), high = 7.6 + (j % 3) * 0.5;
        const swing = Math.sin(at * 6 + j) * 0.1 * (1 - u) + (j & 1 ? 0.5 : -0.4) * u * u;
        put(`lamp${j}`, hallLamp, q.x, m.y + lerp(high, 2, u * u), q.z, { s: 2.7 * k, rz: swing, rx: swing * 0.6, ry: j });
      });
    },
    live(m, i) {
      if (i.at < -0.3) rise(m, L, i.point(0.15, 2.1, 0.24), { rate: 20, r: 0.4, up: 2.6 });
    },
    strike(m, { g, y, marks, point, sfx, shake }) {
      const at = point(0.5, 0, -0.27);
      boom(g, L, at.x, y, at.z, 1.5, { k: 0.3, light: 2, crack: false });
      marks.forEach((q, i) => later(g, i * 0.025, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i < 2 ? 4 : 0 });
        // Glass and brass, and the flame that was in it.
        g.vfx.debris(q.x, q.y + 0.5, q.z, { color: [O.brass, O.brassHi, 0x8fc4ff, 0xe6f2ff], count: 12, speed: 6, up: 5, size: [0.08, 0.26], spread: 0.5, life: 2.4 });
        g.vfx.prism(q.x, q.y, q.z, { w: 0.9, h: 2.6, color: L.hue, core: 0xffffff, rise: 0.04, hold: 0.16, fall: 0.5, taper: 0.1, alpha: 0.85, kind: 'light' });
        sfx(1900 + i * 160, 0.18, 'triangle', 0.07, -900);
      }));
      thud(g, 56, 720, 0.2);
      later(g, 0.05, () => tone(g, 2600, 0.3, 'sine', 0.05, -1500));
      shake(0.55);
    },
  },
  // Down on one knee, the staff stood before her in both hands and her head bowed on it. The light leaves her; not at her feet.
  gutter: {
    live(m, i) {
      if (i.at < -0.05) gather(m, L, i.point(0.95, 2.05), { rate: 26, r: 2.6 });
      else if (i.at > 0) rise(m, L, i.point(0.3, 0.1), { rate: 30, r: 1.6, up: 1.6 });
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.52);
      boom(g, L, at.x, y, at.z, 1.8, { k: 0.4, light: 3, crack: false });
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.18, n: 14, k: 0.6 });
      for (let k = 0; k < 3; k++) later(g, k * 0.07, () => g.vfx.ring(x, y + 0.7 - k * 0.2, z, { color: k ? L.hue : L.hi, r0: s.r0, r1: s.r, life: 0.55, thick: 0.18 }));
      // The place at her feet that it leaves alone, for as long as one could want it.
      g.vfx.ring(x, y + 0.1, z, { color: 0xffe2a0, r0: s.r0 * 0.84, r1: s.r0 * 0.9, life: 0.9, thick: 0.1, gain: 0.9 });
      thud(g, 54, 330, 0.2);
      chime(g, 440, 0.12, 4);
      later(g, 0.1, () => sfx(300, 0.8, 'sine', 0.1, -210));
      shake(0.5);
    },
  },
  // The staff comes down level under her arm, and she puts the lamp out before her to see by.
  longwick: {
    live(m, i) {
      if (i.at < -0.04) gather(m, L, i.point(1.3, 1.12, -0.24), { rate: 34, r: 2.2 });
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const a = point(1.9, 1.08, -0.2), far = { x: x + Math.sin(yaw) * s.l, y: y + 0.9, z: z + Math.cos(yaw) * s.l };
      // One long flame, held steady, then let go.
      for (let k = 0; k < 6; k++) later(g, k * 0.1, () => beam(g, L, a, far, 2.3 - k * 0.24, 0.2));
      g.vfx.flash(a.x, a.y, a.z, L.hue, 6, 0.5, 16);
      lane(g, L, x, y, z, yaw, 2, s.l, s.w, { secs: 0.24, k: 0.42, streak: false });
      for (let k = 1; k <= 4; k++) later(g, k * 0.05, () => { const d = (s.l * k) / 4; g.vfx.ring(x + Math.sin(yaw) * d, y + 1, z + Math.cos(yaw) * d, { color: L.hi, axis: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, r0: 0.3, r1: s.w * 0.62, life: 0.32, thick: 0.16 }); });
      thud(g, 72, 540, 0.16);
      tone(g, 784, 0.8, 'sine', 0.12, -90);
      later(g, 0.05, () => sfx(1176, 0.6, 'triangle', 0.07, -200));
      shake(0.45);
    },
  },
};

/** Her attacks as she makes them, and with what they bring into the hall. */
const all = Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, { ...o, stage: moves[k].stage }]));

export default makeGrand(TYPE, {
  look: L,
  height: 2.5,
  rageText: 'GOOD NIGHT, THEN',
  build: buildMaiden,
  body: fighterBody({ moves: all, dies: goesOut, gone: DONE.gone }),
  tones: { snuff: [260, 0.7, 'sine'], moths: [523, 0.5, 'triangle'], lampfall: [392, 0.8, 'triangle'], gutter: [294, 0.9, 'sine'], longwick: [587, 0.7, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The light in the lamp before her brow, going up past her face; and of those at her girdle.
    rise(m, L, i.point(0.26, 1.98), { rate: 3, r: 0.12, up: 0.7, size: 0.05, key: 'wickR' });
    rise(m, L, i.point(0.1, 0.9), { rate: 3, r: 0.3, up: 0.6, size: 0.05, key: 'wickL' });
    if (i.enraged) rise(m, L, i.point(0, 0.15), { rate: 18, r: 1.3, up: 2, key: 'rage' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
