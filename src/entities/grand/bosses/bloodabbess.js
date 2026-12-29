import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ease, lerp } from '../../forgeKit.js';
import { hangForm } from '../../formRig.js';
import { geyser } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { clock } from '../../elfRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildMarrowen, laid, letsGo } from '../marrowen.js';
import { CUP, GASH, LEAF, MARROWEN_U, ROPE, SPIKE, marrowenForm } from '../marrowenForm.js';

/**
 * Marrowen, the Blood Abbess, who has not touched the floor of her own chapel in ninety years (src/data/grandBosses.js). She swings the censer round her at the end of its chain; she reads the
 * litany, and it unrolls down the nave as she reads it, and is lit; she pours for five and the cups come up to be filled; she takes hold of the rope and the vesper bell answers over her head, and
 * what is on the floor stands up in rings to it; and she opens her arms, and the nine nails go out from her.
 *
 * What of that is hers, and how she hangs and falls, is src/entities/grand/marrowen.js; here is what it does to the chapel.
 */
const TYPE = 'bloodabbess';
const L = LOOKS.blood;
const SILVER = LOOKS.silver;
const KIT = GRAND_KITS[TYPE].kit;
const { sin, cos, max, min, PI, atan2, hypot } = Math;
const TAU = PI * 2;
const U = MARROWEN_U;
const clamp01 = (v) => max(0, min(1, v));
/** Up at `a` and down again `secs` after, as anything does that is thrown. */
const thrown = (s, a, secs) => sin(PI * clamp01((s - a) / secs)) ** 0.8;

/* ------------------------------ what she keeps in the chapel ------------------------------ */

let hung = null;
/** Carved with the rest of her, but its own light. */
const piece = (parent, at, id) => (hung ||= hangForm(marrowenForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(parent, at, id);
const kept = (id) => () => { const g = new Group(); piece(g, [0, 0, 0], id); return g; };
const [leaf, read, roll, cup, full, crown, spike, rope] = ['leaf', 'read', 'roll', 'cup', 'full', 'crown', 'spike', 'rope'].map(kept);
/** The bell; and its tongue, that is a little behind it. */
function bell() {
  const g = new Group();
  piece(piece(g, [0, 0, 0], 'bell'), [0, 0, 0], 'clapper').name = 'tongue';
  return g;
}
const HAND = new Vector3();
const D = new Vector3();
/** Where a blow of hers is laid out from: where she was and faced as it was marked. */
const from = (m) => m.windAt || m;
const out = (o, yaw, d) => [o.x + sin(yaw) * d, o.z + cos(yaw) * d];
/** Something as long as `long` metres, from `a` to `b`: its place and how it is turned. */
const between = (a, b) => ({ at: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], ry: atan2(b.x - a.x, b.z - a.z), rx: atan2(a.y - b.y, hypot(b.x - a.x, b.z - a.z)), l: a.distanceTo(b) });
/** A leaf of the litany is as wide as the way of it is. */
const PAGE = { s: KIT.skills.litany.w / 2 / (LEAF.wide * U) };
PAGE.long = LEAF.long * U * PAGE.s;
const CUPS = 3.3;
const RINGS = [[5.7, 10], [8.5, 14], [11.3, 18]];

/** What each of her attacks does to it: `stage` for as long as it runs, `live` what comes off her, and `strike` as it lands. */
const moves = {
  // Out against the weight of it, and round, and the silver goes to the end of what holds it.
  censer: {
    live(m, i) {
      const c = m.marrowen?.ball;
      if (!c || i.at < -0.36 || i.at > 0.5) return;
      for (const { R } of monsterEvents(m, 'swung', 60)) m.game.fx.emit(c.x + (R() - 0.5) * 0.5, c.y + (R() - 0.5) * 0.5, c.z + (R() - 0.5) * 0.5, (R() - 0.5) * 0.8, 0.3 + R(), (R() - 0.5) * 0.8, [L.hue, L.hi, 0xff6a50][(R() * 3) | 0], 0.12 + 0.08 * R(), 0.6, 1);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (const k of [0, 1]) later(g, k * 0.12, () => edge(g, k ? SILVER : L, x, y + 0.9 + k * 0.3, z, yaw + k * PI, s.r - 0.6, { sweep: 4.6, thick: 1.6 - k * 0.5, life: 0.34 }));
      hoop(g, L, x, y, z, 2, s.r, { secs: 0.2, n: 12, k: 0.6 });
      boom(g, L, x, y, z, s.r, { k: 0.4, crack: false, light: 5 });
      thud(g, 66, 300, 0.18);
      chime(g, 660, 0.09, 3);
      for (let k = 0; k < 4; k++) later(g, k * 0.08, () => sfx(300 - k * 30, 0.1, 'triangle', 0.07, 160));
      shake(0.42);
    },
  },
  // The roll goes from her hand down the middle of the nave; she has it by heart, and it is lit from the first line.
  litany: {
    stage(put, s, { m }) {
      const o = from(m);
      const len = KIT.skills.litany.l;
      if (s < -0.56 || s > 1.1) return;
      const first = 1.7;
      const n = Math.ceil((len - first) / PAGE.long);
      const long = (len - first) / n;
      const far = lerp(first, len - 0.2, s < 0 ? 1 - (1 - clamp01((s + 0.54) / 0.48)) ** 1.7 : 1);
      for (let i = 0; i < n; i++) {
        const a = first + i * long;
        const got = clamp01((far - a) / long);
        // Read, it burns away from her end to the other.
        const gone = ease(0.36 + i * 0.05, 0.66 + i * 0.05, s);
        if (got < 0.03 || gone > 0.97) continue;
        const [x, z] = out(o, o.yaw, a + (got * long) / 2);
        const hot = s > -0.03 + i * 0.008;
        put(`leaf${i}`, hot ? read : leaf, x, m.y + (hot ? 0.04 + 0.03 * sin(s * 30 + i) : 0.02), z, { ry: o.yaw, sx: PAGE.s * (1 - gone) * (i ? 1 : 0.8), sy: PAGE.s, sz: (PAGE.s * got * long) / PAGE.long });
      }
      const [x, z] = out(o, o.yaw, far);
      const left = lerp(1.5, 0.6, (far - first) / len) * (1 - ease(0.25, 0.4, s));
      if (left > 0.02) put('roll', roll, x, m.y + 4 * U * left + 0.03, z, { ry: o.yaw, rx: (far * 1.2) / left, sx: PAGE.s, sy: left, sz: left });
      // The end of it is in her hand, until she has done.
      const burnt = ease(0.02, 0.26, s);
      if (burnt < 0.96) {
        m.model.parts.handL.getWorldPosition(HAND);
        D.set(...out(o, o.yaw, first + 0.1)).setZ(D.y).setY(m.y + 0.06);
        const b = between(HAND, D);
        put('hung', s > -0.03 ? read : leaf, ...b.at, { ry: b.ry, rx: b.rx, sx: PAGE.s * (1 - burnt) * 0.4, sy: PAGE.s * 0.5, sz: b.l / (LEAF.long * U) });
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, L, x, y, z, yaw, 1.4, s.l, s.w, { secs: 0.24, k: 0.6, tear: false });
      for (let k = 0; k < 8; k++) {
        const d = 2.2 + (k * (s.l - 3)) / 7;
        later(g, k * 0.03, () => geyser(g, x + sin(yaw) * d, y, z + cos(yaw) * d, s.w * 0.42, { color: L.hue, foam: 0xff9070, tall: 1 }));
      }
      thud(g, 58, 200, 0.18);
      // Nine lines, on one note and then another.
      for (let k = 0; k < 9; k++) later(g, k * 0.05, () => tone(g, [196, 196, 220, 196, 175, 196, 220, 262, 196][k], 0.3, 'triangle', 0.05, 0));
      sfx(98, 0.8, 'sawtooth', 0.06, -10);
      shake(0.44);
    },
  },
  // It runs out of her hand and there is always enough; five streams, one to each cup; and then there is too much.
  communion: {
    stage(put, s, { m }) {
      const o = from(m);
      const p = m.model.parts;
      const at = KIT.spots('communion', o.x, o.z, o.yaw);
      const rim = CUP * U * CUPS;
      at.forEach((q, i) => {
        const up = ease(-0.98 + i * 0.05, -0.6 + i * 0.05, s) * (1 - ease(0.62, 0.95, s));
        const shake = s > -0.2 && s < 0.05 ? sin(s * 90 + i) * 0.05 : 0;
        if (up > 0) put(`cup${i}`, s > -0.26 ? full : cup, q.x, m.y + (up - 1) * rim * 1.05, q.z, { ry: o.yaw + i * 1.3 + (1 - up) * 3, rz: shake, s: CUPS });
        // Over the lip of it, all round.
        const t = i * 0.025;
        const over = thrown(s, t, 0.52);
        if (over > 0.03) { const w = (q.r / (17 * U)) * (0.42 + 0.58 * clamp01((s - t) / 0.24)); put(`crown${i}`, crown, q.x, m.y, q.z, { ry: i, sx: w, sz: w, sy: 4.6 * over }); }
      });
      /* What is on its way there. */
      p.handL.getWorldPosition(HAND);
      const falls = 0.4;
      const T = clock(m) * 2.1;
      const { first, n } = p.poured;
      m.marrowen.strewn = 'communion';
      for (let i = 0; i < n; i++) {
        const [k, j] = [i % 5, (i / 5) | 0];
        const u = (T + j / (n / 5) + k * 0.37) % 1;
        const left = s - u * falls;
        const q = at[k];
        if (left < -0.52 || left > -0.44 - 0.02 * k + 0.36 || s > 0) { laid(m, p.drops, first + i, m.x, m.y + 1, m.z, 0, 1e-4, 1e-4, 1e-4); continue; }
        const y = lerp(HAND.y, m.y + rim, u) + 6.4 * u * (1 - u) * falls * falls * 4;
        const w = 1.3 + 1.1 * sin(i * 2.4) ** 2;
        laid(m, p.drops, first + i, lerp(HAND.x, q.x, u) + 0.05 * sin(i * 5), y, lerp(HAND.z, q.z, u) + 0.05 * cos(i * 3), i, w, w * 1.3, w);
      }
    },
    live(m, i) {
      if (i.at > -0.9 && i.at < -0.2) gather(m, L, m.model.parts.handL.getWorldPosition(HAND), { rate: 20, r: 1.1, size: 0.09 });
    },
    strike(m, { g, marks, shake }) {
      marks.forEach((q, i) => later(g, i * 0.025, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8, light: i ? 0 : 5 });
        geyser(g, q.x, q.y + 0.6, q.z, q.r * 0.7, { color: L.hue, foam: L.hi, tall: 1.35 });
        chime(g, [523, 622, 392, 466, 587][i], 0.06, 2);
      }));
      thud(g, 48, 150, 0.2);
      shake(0.5);
    },
  },
  // Down on the rope, and up with it, and down. It has not been rung in ninety years and is in tune.
  vesperbell: {
    stage(put, s, { m }) {
      const o = from(m);
      const p = m.model.parts;
      m.marrowen.strewn = 'vesperbell';
      // What is on the floor stands up to it, in rings, as sand does on a drum.
      let i = 0;
      RINGS.forEach(([r, n], k) => {
        for (let j = 0; j < n; j++, i++) {
          const a = o.yaw + ((j + 0.5 * (k & 1)) / n) * TAU;
          const h = s < 0 ? 0.1 * ease(-0.4, 0, s) * (1 + sin(s * 60 + i)) : thrown(s, k * 0.06, 0.46) + 0.34 * thrown(s, 0.52 + k * 0.05, 0.34);
          const [x, z] = out(o, a, r);
          const w = (TAU * r) / n / (34 * U);
          laid(m, p.sprays, i, x, m.y, z, a, w * (h > 0.01 ? 1 : 1e-3), max(1e-4, 3.4 * h * (0.84 + 0.16 * sin(i * 2.1))), w * (h > 0.01 ? 1 : 1e-3));
        }
      });
      if (s < -1.05 || s > 1.05) return;
      const show = ease(-1.05, -0.72, s) * (1 - ease(0.78, 1.05, s));
      const top = m.y + 9 + (1 - show) * 6;
      // It is slow to start, and swings its widest as it speaks.
      const beat = (s + 0.02) * 7.4 + PI / 2;
      const swing = sin(beat) * lerp(0.08, 0.5, ease(-0.8, 0, s)) * (1 - ease(0.3, 1.05, s) * 0.7);
      const b = put('bell', bell, o.x, top, o.z, { ry: o.yaw, rx: swing, s: 2.7 });
      if (b) b.getObjectByName('tongue').rotation.x = -swing * 0.6 - sin(beat - 0.7) * 0.34 * ease(-0.6, 0, s);
      // The rope of it: from under the beam to her hand, and what is over of it below that.
      p.handL.getWorldPosition(HAND);
      D.set(o.x, top - 1.2, o.z);
      const l = D.distanceTo(HAND);
      const n = 4;
      const { ry, rx } = between(D, HAND);
      for (let k = 0; k < n; k++) put(`rope${k}`, rope, lerp(D.x, HAND.x, k / n), lerp(D.y, HAND.y, k / n), lerp(D.z, HAND.z, k / n), { ry, rx: rx - PI / 2, sx: 1.8, sz: 1.8, sy: (l / n / (ROPE * U)) * 1.02 });
      put('tail', rope, HAND.x, HAND.y, HAND.z, { rx: 0.16 * cos(beat), ry: o.yaw, sx: 1.8, sz: 1.8, sy: 1.9 });
    },
    live(m, i) {
      if (i.at > -0.5 && i.at < 0) gather(m, SILVER, i.point(0, 3), { rate: 14, r: 2.6 });
    },
    strike(m, { g, s, x, y, z, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.26, n: 16, k: 0.6 });
      hoop(g, SILVER, x, y, z, s.r0, s.r * 0.98, { secs: 0.4, n: 10, k: 0.3 });
      for (let k = 0; k < 3; k++) later(g, k * 0.12, () => g.vfx.ring(x, y + 6.7 - k * 0.6, z, { color: k ? L.hi : 0xffffff, r0: 1.4, r1: 7 - k, life: 0.5, thick: 0.14 }));
      // One bell, and what a great one has in it: the strike, the hum under it, the third.
      sfx(147, 2.2, 'sine', 0.26, -3);
      sfx(294, 1.6, 'triangle', 0.13, -4);
      sfx(349, 1.2, 'sine', 0.08, -3);
      sfx(73, 2.4, 'sine', 0.2, -1);
      thud(g, 60, 900, 0.12);
      shake(0.6);
    },
  },
  // They come up out of her head and stand over it, and turn, and lie level; her arms open; and she lets them go.
  ninewounds: {
    stage(put, s, { m }) {
      const o = from(m);
      const len = KIT.skills.ninewounds.l;
      const p = m.model.parts;
      m.marrowen.strewn = 'ninewounds';
      const size = 2.2;
      const long = SPIKE * U * size;
      KIT.lines('ninewounds', o.yaw).forEach((a, i) => {
        /* Where it has been, the floor is open. */
        for (let k = 0; k < 3; k++) {
          const each = (len - 1.7) / 3;
          const [x, z] = out(o, a, 1.7 + (k + 0.5) * each);
          const w = clamp01((s - 0.02 - k * 0.03) / 0.09) * (1 - ease(0.7 + k * 0.05, 1 + k * 0.03, s));
          laid(m, p.gashes, i * 3 + k, x, m.y, z, a, 2 * max(1e-4, w), 1.7 * max(1e-4, w), ((each * 1.08) / (GASH * U)) * max(1e-4, min(1, w * 2)));
        }
        const t0 = -1 + i * 0.02;
        const come = ease(t0, t0 + 0.16, s) * (1 - ease(0.8, 1, s));
        if (come < 0.02) return;
        // Points down over her, in a crown; round, and outward; drawn back; and out.
        const turn = (1 - ease(-0.8, -0.26, s)) * 2.4;
        const level = ease(-0.62, -0.24, s);
        const flies = clamp01((s + 0.05) / 0.13);
        const d = s < -0.05 ? lerp(0.8, 1.9, ease(-0.9, -0.4, s)) - ease(-0.26, -0.06, s) * 0.9 : lerp(1, len - 0.2 - long, flies);
        const y = s < -0.05 ? lerp(5, 2.5, level) + 0.06 * sin(s * 5 + i * 0.7) * (1 - level) : lerp(2.5, 0.72, flies);
        const [x, z] = out(o, a + turn, d);
        put(`nail${i}`, spike, x, m.y + y - ease(0.8, 1, s) * 1.2, z, { ry: a + turn, rx: lerp(1.45, 0, level) + 0.27 * flies, rz: i, s: come * size });
      });
    },
    live(m, i) {
      if (i.at < -0.1) rise(m, SILVER, i.point(0, 2), { rate: 14, r: 2, up: 0.4, size: 0.08, life: 0.7, key: 'nails' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        lane(g, L, x, y, z, a, 1.4, s.l, s.w, { secs: 0.18, k: 0.34, tear: false, streak: false });
        const [sn, cs] = [sin(a), cos(a)];
        beam(g, SILVER, { x: x + sn * 1.4, y: y + 1.6, z: z + cs * 1.4 }, { x: x + sn * (s.l - 1), y: y + 0.6, z: z + cs * (s.l - 1) }, 0.5, 0.22);
        later(g, 0.1 + i * 0.006, () => { scatter(g, x + sn * (s.l - 0.7), y + 0.3, z + cs * (s.l - 0.7), [SILVER.hi, SILVER.hue, L.hue], 7, 4, 0.1, 0.5, 9, 3); });
      });
      thud(g, 64, 620, 0.2);
      for (let k = 0; k < 9; k++) later(g, 0.08 + k * 0.014, () => sfx(1500 + (k % 4) * 170, 0.08, 'triangle', 0.045, -500));
      shake(0.52);
    },
  },
};

/** Her attacks as she makes them, and with what they bring into the chapel. */
const all = Object.fromEntries(Object.entries(MOVES).map(([k, o]) => [k, { ...o, stage: moves[k].stage }]));

export default makeGrand(TYPE, {
  look: L,
  height: 2.5,
  rageText: 'THE CUPS ARE FULL',
  build: buildMarrowen,
  body: fighterBody({ moves: all, dies: letsGo, gone: DONE.gone }),
  tones: { censer: [330, 0.5, 'triangle'], litany: [196, 0.9, 'triangle'], communion: [262, 0.8, 'sine'], vesperbell: [110, 0.9, 'sine'], ninewounds: [880, 0.6, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The censer is never out.
    const c = m.marrowen?.ball;
    if (c) for (const { R } of monsterEvents(m, 'incense', i.enraged ? 9 : 4)) m.game.fx.emit(c.x + (R() - 0.5) * 0.3, c.y + 0.1, c.z + (R() - 0.5) * 0.3, (R() - 0.5) * 0.3, 0.3 + R() * 0.4, (R() - 0.5) * 0.3, [L.hue, L.hi][(R() * 2) | 0], 0.05 + 0.04 * R(), 1, -0.4);
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
