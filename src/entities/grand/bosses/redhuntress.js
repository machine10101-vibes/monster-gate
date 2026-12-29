import { Group, MeshBasicMaterial } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ease, lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, gather, hoop, lane, later, rise, scatter, thud } from '../looks.js';
import { DONE, MOVES, buildRosaline, closesOver } from '../rosaline.js';
import { HOUND, ROSALINE_U, rosalineForm } from '../rosalineForm.js';

/**
 * Rosaline Thorne, the Red Huntress: keeper of the hedge maze and of what grows at the heart of it
 * (src/data/grandBosses.js). What she shoots she has grown, long-stemmed, and it opens where it lands. She looses five
 * at once down five paths; she kneels and sends one along the ground, and it comes up all the way; she shoots straight
 * up, and puts out a hand to feel for the first of it; she shuts herself up like a bud and the garden opens round her;
 * and she puts two fingers to her lips, and the pack comes out of the hedge.
 *
 * What of that is hers, and how she stands and falls, is src/entities/grand/rosaline.js; here is what it does to the garden.
 */
const TYPE = 'redhuntress';
const L = LOOKS.rose;
const KIT = GRAND_KITS[TYPE].kit;
const TAU = Math.PI * 2;
const SIZE = 1.9;
const THORN = 0x7c6450;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** 0 before `a`, 1 after `b`, by way of a slow start and a slow stop. */
const go = (a, b, s) => ease(a, b, s);

/* ------------------------------ what she grows ------------------------------ */

let hung = null;
/** A joint to hang what is not on her: carved with the rest of her, but its own light. */
const piece = (parent, at, id) => (hung ||= hangForm(rosalineForm(), ROSALINE_U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(parent, at, id);
const grown = (id) => () => { const g = new Group(); piece(g, [0, 0, 0], id); return g; };
/** What she shoots, its stem at the origin and the bud along +z; the same open, on the ground, as wide as a table; canes that come up together, and lengths of hedge. */
const stem = grown('arrow');
const opened = grown('wide');
const CLUMPS = [grown('clump0'), grown('clump1')];
const HEDGES = [grown('hedge0'), grown('hedge1')];
const LEGS = [['fore', 1], ['fore', -1], ['hind', 1], ['hind', -1]];
/** One of the pack; and what of it moves. */
function hound() {
  const g = new Group();
  const body = piece(g, [0, 0, 0], 'hound');
  const head = piece(body, HOUND.head, 'muzzle');
  head.name = 'head';
  piece(head, HOUND.jaw, 'mandible').name = 'jaw';
  LEGS.forEach(([k, s], i) => { piece(body, [HOUND[k][0] * s, HOUND[k][1], HOUND[k][2]], `${k}paw`).name = `leg${i}`; });
  return g;
}
const joints = new WeakMap();
const jointed = (q) => { if (!joints.has(q)) joints.set(q, Object.fromEntries(['head', 'jaw', 'leg0', 'leg1', 'leg2', 'leg3'].map((k) => [k, q.getObjectByName(k)]))); return joints.get(q); };

/** Where a blow of hers is laid out from: where she stood and faced as it was marked. */
const from = (m) => m.windAt || m;
const out = (o, yaw, d) => [o.x + Math.sin(yaw) * d, o.z + Math.cos(yaw) * d];
/** Up out of the ground at `a`, down again by `b`: how much of a thing that grows there stands at `s`. */
const up = (s, a, b, grow = 0.14, wither = 0.34) => (s < a ? 0 : go(a, a + grow, s) * (1 + 0.12 * Math.sin(clamp01((s - a) / (grow * 1.6)) * Math.PI)) * (1 - go(b - wither, b, s)));

/** What each of her attacks does to it: `stage` for as long as it runs, `live` what comes off her, and `strike` as it lands. */
const moves = {
  // Five at once, side on, the string at her cheek; each goes down a path of its own and opens at the end of it.
  bouquet: {
    stage(put, s, { m }) {
      if (s < 0) return;
      const o = from(m);
      KIT.lines('bouquet', o.yaw).forEach((a, i) => {
        const d = lerp(1.6, 16.2, clamp01(s / 0.2));
        const [x, z] = out(o, a, d);
        if (s < 0.22) put(`shot${i}`, stem, x, m.y + lerp(2.35, 0.3, clamp01(s / 0.2) ** 1.6), z, { ry: a, rx: 0.06 + 0.2 * clamp01(s / 0.2), s: SIZE });
        // They open where they come down, and a smaller one half way, where they shook a petal loose.
        for (const [k, at, r] of [[0, 15.6, 3.2], [1, 8.2 + (i & 1) * 2.6, 2]]) {
          const [px, pz] = out(o, a, at);
          put(`rose${i}${k}`, opened, px, m.y + 0.02, pz, { ry: a + i, s: 0.7 * r * up(s, at * 0.0128, 1.2) });
        }
      });
    },
    strike(m, { g, s, x, y, z, lines, point, sfx, shake }) {
      const at = point(0.6, 1.3);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue], 14, 5, 0.1, 0.6, 3, 2);
      for (const a of lines) {
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.22, step: 4.6, k: 0.3, tear: false });
        later(g, 0.2, () => boom(g, L, x + Math.sin(a) * 15.9, y, z + Math.cos(a) * 15.9, 1.9, { k: 0.4, light: 0 }));
      }
      sfx(520, 0.16, 'triangle', 0.18, -380);
      sfx(1300, 0.1, 'sawtooth', 0.05, -900);
      later(g, 0.2, () => thud(g, 84, 260, 0.14));
      shake(0.26);
    },
  },
  // On one knee, the bow laid nearly flat: it goes in at her feet and comes up all the way to the wall.
  briarshot: {
    stage(put, s, { m }) {
      if (s < 0) return;
      const o = from(m);
      for (let i = 0; i < 11; i++) {
        const d = 2.2 + i * 1.85, t = i * 0.024;
        const [x, z] = out(o, o.yaw, d), side = i & 1 ? 1 : -1;
        put(`cane${i}`, CLUMPS[i & 1], x + Math.cos(o.yaw) * side * 0.34, m.y, z - Math.sin(o.yaw) * side * 0.34, { ry: o.yaw + side * (0.5 + (i % 3) * 0.2), s: (1.5 + (i % 3) * 0.16) * up(s, t, 1.24 + t * 0.4) });
      }
    },
    strike(m, { g, s, x, y, z, yaw, point, sfx, shake }) {
      const at = point(0.8, 0.4);
      scatter(g, at.x, at.y, at.z, [L.hi, L.hue, THORN], 12, 5, 0.1, 0.5, 5, 2);
      lane(g, L, x, y, z, yaw, 1, s.l, s.w, { secs: 0.27, k: 0.42 });
      thud(g, 62, 340, 0.2);
      for (let k = 0; k < 6; k++) later(g, 0.03 + k * 0.045, () => sfx(170 + k * 46, 0.09, 'sawtooth', 0.08, -90));
      shake(0.42);
    },
  },
  // Straight up, and she does not watch them down: by the time they land she is at the bottom of a curtsey.
  roserain: {
    stage(put, s, { m, p }) {
      const o = from(m);
      if (s > -0.56 && s < -0.24) {
        // Off the string, and out of sight.
        const h = (s + 0.56) / 0.32;
        for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, d = 0.3 + h * 1.7; put(`up${i}`, stem, o.x + Math.sin(o.yaw) * 0.5 + Math.sin(a) * d, m.y + 3.4 + h * 15, o.z + Math.cos(o.yaw) * 0.5 + Math.cos(a) * d, { rx: -Math.PI / 2 + 0.1 * Math.cos(a), rz: s * 14 + i, s: SIZE }); }
      }
      KIT.spots('roserain', o.x, o.z, o.yaw).forEach((q, i) => {
        const t0 = -0.3 + (i % 4) * 0.03;
        // (They stand in it by their points for a moment, and it opens round them.)
        if (s > t0 && s < 0.1) put(`fall${i}`, stem, q.x, m.y + 1.92 + Math.max(0, -s) * 40, q.z, { rx: Math.PI / 2 - 0.12, ry: i * 1.7, s: SIZE * 1.15 });
        if (s >= 0) put(`rose${i}`, opened, q.x, m.y + 0.02, q.z, { ry: i * 1.1, s: 2.8 * up(s, i * 0.012, 1.3) });
      });
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.022, () => boom(g, L, q.x, q.y, q.z, q.r, { k: 0.62, light: i ? 0 : 4 })));
      thud(g, 58, 210, 0.18);
      for (let k = 0; k < 4; k++) later(g, k * 0.05, () => sfx(620 - k * 90, 0.14, 'triangle', 0.08, -240));
      shake(0.46);
    },
  },
  // Arms crossed, head down, everything drawn in; then all of it opens, she and the garden together.
  thicket: {
    live(m, i) {
      if (i.at < -0.08) gather(m, L, i.point(0.1, 0.9), { rate: 26, r: 3.4, size: 0.12 });
    },
    stage(put, s, { m, t }) {
      const o = from(m);
      if (s < -0.5) return;
      // The first of it is through the ground before she opens: that ring is where not to stand.
      const show = s < 0.2 ? 0.2 * go(-0.5, -0.2, s) * (1 + 0.14 * Math.sin(t * 38)) : 0;
      for (let i = 0; i < 22; i++) {
        const far = i >= 9, n = far ? 13 : 9, k = far ? i - 9 : i;
        const a = o.yaw + ((k + (far ? 0.5 : 0)) / n) * TAU;
        const [x, z] = out(o, a, far ? 8.3 : 4.6);
        const h = Math.max(show, up(s, (far ? 0.05 : 0) + (k % 3) * 0.012, 1.26, 0.12)), size = far ? 2.6 : 2.1;
        put(`hedge${i}`, HEDGES[k & 1], x, m.y, z, { ry: a, sx: size * (0.8 + 0.2 * Math.min(1, h)), sy: size * h, sz: size });
      }
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0, 1.5);
      scatter(g, at.x, at.y, at.z, L.chips, 26, 6, 0.13, 1.2, 3, 3);
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.13, n: 12, k: 0.4 });
      thud(g, 48, 300, 0.22);
      for (let k = 0; k < 5; k++) later(g, k * 0.03, () => sfx(130 + k * 60, 0.12, 'sawtooth', 0.08, -60));
      shake(0.55);
    },
  },
  // Two fingers to her lips, head back; then the arm goes out, and so does everything that was waiting in the hedge.
  callthepack: {
    stage(put, s, { m }) {
      const o = from(m);
      if (s < -0.62) return;
      KIT.lines('callthepack', o.yaw).forEach((a, i) => {
        const wait = go(-0.62, -0.3, s), run = clamp01(s / 0.44);
        const gone = go(0.5, 0.78, s), d = 2.1 + 11.6 * run + gone * 1.4;
        const [x, z] = out(o, a, d);
        const step = (s > 0 ? d * 1.5 : 0) + i * 0.9;
        const leap = s > 0 ? Math.abs(Math.sin(step)) * 0.42 : -0.34 * go(-0.3, -0.06, s);
        const q = put(`hound${i}`, hound, x, m.y + leap, z, { ry: a, rx: s > 0 ? Math.cos(step) * 0.16 : 0.1 * go(-0.3, -0.06, s), s: 1.95 * wait * (1 - gone) });
        if (!q) return;
        const { leg0: fl, leg1: fr, leg2: hl, leg3: hr, head, jaw } = jointed(q);
        // Gathered on their haunches until she lets them go; then stretched and gathered, stretched and gathered.
        const g = s > 0 ? Math.sin(step) : 0;
        const sit = s > 0 ? 0 : go(-0.3, -0.06, s);
        fl.rotation.x = -g * 1.05 - sit * 0.5;
        fr.rotation.x = -Math.sin(step - 0.5) * 1.05 * (s > 0 ? 1 : 0) - sit * 0.4;
        hl.rotation.x = g * 1.1 - sit * 0.6;
        hr.rotation.x = Math.sin(step - 0.4) * 1.1 * (s > 0 ? 1 : 0) - sit * 0.5;
        head.rotation.x = 0.3 * sit + (s > 0 ? 0.2 - 0.16 * g : 0);
        jaw.rotation.x = 0.12 + (s > 0 ? 0.44 : 0.2 * sit);
      });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      for (const a of lines) lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.42, step: 3.4, k: 0.34, streak: false });
      lines.forEach((a, i) => later(g, 0.02 + i * 0.05, () => { sfx(170 - i * 12, 0.3, 'sawtooth', 0.11, -70); sfx(340 - i * 20, 0.16, 'square', 0.05, -160); }));
      thud(g, 54, 150, 0.2);
      shake(0.48);
    },
    live(m, i) {
      // The whistle, twice.
      if (i.at > -0.5 && i.at < -0.1) { const h = i.point(0.26, 1.62); rise(m, LOOKS.silver, h, { rate: 18, r: 0.12, up: 0.9, size: 0.05, life: 0.4, key: 'whistle' }); }
    },
  },
};

/** Her attacks as she makes them, and with what they bring into the garden. */
const all = Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, { ...o, stage: moves[k].stage }]));

export default makeGrand(TYPE, {
  look: L,
  height: 2.45,
  rageText: 'THEY WERE WHITE WHEN SHE PLANTED THEM',
  build: buildRosaline,
  body: fighterBody({ moves: all, dies: closesOver, gone: DONE.gone }),
  tones: { bouquet: [300, 0.5, 'triangle'], briarshot: [120, 0.6, 'sawtooth'], roserain: [420, 0.7, 'triangle'], thicket: [90, 0.8, 'sawtooth'], callthepack: [1760, 0.34, 'sine'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, L, i.point(0, 1.75), { rate: 8, r: 0.9, up: 0.3, size: 0.1, life: 1.5, g: 1.5, key: 'petals' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
