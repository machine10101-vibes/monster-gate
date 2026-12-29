import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ease3 } from '../../beastMove.js';
import { clock } from '../../elfRig.js';
import { hangForm } from '../../formRig.js';
import { gust } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { DONE, MOVES, buildAuronax, goes, goesDown, mouthIn, sunIn, tipIn } from '../auronax.js';
import { AURONAX_U as U, auronaxThing, readyThing } from '../auronaxForm.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';

/**
 * Auronax, the Sunwound Wyrm, who wound himself round the Sun Engine and went to sleep there (src/data/grandBosses.js).
 * He bites a long way in front of him, breathes the sun down three lanes of the hall, sends his tail once round it,
 * knocks down everything before him with both wings, and is drawn out and roars, so that the works come in from the roof.
 * When he is roused the Engine strikes twelve through him (src/entities/grand/specials/sunwyrm.js). His body is in
 * src/entities/grand/auronaxForm.js, and how he goes in src/entities/grand/auronax.js.
 */
const G = GRAND_KITS.sunwyrm;
const L = LOOKS.sun;
const GOLD = LOOKS.brass;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp01 = (v) => min(1, max(0, v));
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const mouth = new Vector3();
const middle = new Vector3();

/** The works that come in from the roof: each of them is carved the first time it is wanted, or before (`live`, below). */
const geos = new Proxy({}, { get: (_, id) => auronaxThing(id) });
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm({ geos }, U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
/** Each of them, how far it reaches down from its middle, and how it is heeled over where it stops. */
const WORKS = [['great', 12.2, 0.5], ['weight', 13.4, -0.36], ['blued', 11.2, 0.28], ['bob', 12.2, -0.6]].map(([id, r, lean]) => ({ make: piece(id), r, lean }));
/** How much bigger they are than he has them in him. */
const LARGE = 3.6;

/** What each of his attacks does to the hall. */
const moves = {
  // His neck is drawn back into an S over his shoulders; then it is all the way out, and shut.
  wyrmbite: {
    strike(m, { g, x, z, yaw, marks: [q], shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1 });
      // Two rows of teeth meeting.
      for (const s of [-1, 1]) {
        edge(g, GOLD, q.x - sin(yaw) * 2.4, q.y + 1.5 - s * 0.5, q.z - cos(yaw) * 2.4, yaw, 5, { sweep: 1.7, thick: 1.4, life: 0.24 });
        for (let k = 0; k < 5; k++) {
          const w = (k - 2) * 0.95;
          const a = { x: q.x + cos(yaw) * w, y: q.y + (s > 0 ? 4.4 : 0.1), z: q.z - sin(yaw) * w };
          beam(g, GOLD, a, { x: a.x + sin(yaw) * 0.6, y: q.y + 1.8, z: a.z + cos(yaw) * 0.6 }, 0.5, 0.26);
        }
      }
      scatter(g, q.x, q.y + 1.2, q.z, GOLD.chips, 26, 8, 0.17, 0.9, 9, 4);
      gust(g, x, q.y, z, yaw, 8, { chips: GOLD.chips, dust: GOLD.dust }, { wide: 0.5 });
      thud(g, 40, 520, 0.26);
      tone(g, 1500, 0.09, 'square', 0.1, -900);
      shake(0.75);
    },
  },
  // The light goes round him, link by link, and up his neck, and out.
  sunbreath: {
    live(m, i) {
      const g = m.game;
      if (i.at < 0) {
        const u = clamp01(1 + i.at / 1.35);
        gather(m, L, mouthIn(m, 6, mouth), { rate: 50, r: 4.4, size: 0.16 });
        rise(m, L, sunIn(m, middle), { rate: 20 + 40 * u, r: 1.8, up: 3, size: 0.14, key: 'swell' });
        return;
      }
      if (i.at > 1) return;
      for (const { R } of monsterEvents(m, 'sunbreath', 110)) {
        const w = [-0.4, 0, 0.4][(R() * 3) | 0] + (R() - 0.5) * 0.14;
        const h = mouthIn(m, 2, mouth);
        const v = 20 + R() * 12;
        const a = m.yaw + w;
        g.fx.emit(h.x, h.y, h.z, sin(a) * v, -1.6 + R() * 1.8, cos(a) * v, R() < 0.3 ? L.hi : R() < 0.7 ? L.hue : L.deep, 0.2 + R() * 0.26, 0.6 + R() * 0.25, -1.4);
      }
      for (const { R } of monsterEvents(m, 'breathfire', 26)) {
        const a = m.yaw + [-0.4, 0, 0.4][(R() * 3) | 0];
        const d = 8 + R() * 17;
        g.vfx.plume(m.x + sin(a) * d, m.y + 0.3, m.z + cos(a) * d, { color: [L.hue, L.hi, L.deep], count: 3, spread: 1.4, out: 0.8, up: 4.4, size: 1.2, life: 0.55, grow: 1.6, alpha: 0.85, lift: 2.4, drag: 1, hot: 1, dir: { x: sin(a) * 5, z: cos(a) * 5 } });
      }
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const h = mouthIn(m, 0).clone();
      for (const [k, a] of lines.entries()) {
        const far = { x: x + sin(a) * s.l, y: y + 0.6, z: z + cos(a) * s.l };
        for (const t of [0, 0.22, 0.46, 0.7]) later(g, t + k * 0.03, () => beam(g, L, h, far, 3 - t * 1.6, 0.36));
        lane(g, L, x, y, z, a, 7, s.l, s.w, { secs: 0.24, k: 1, streak: false });
        g.vfx.flash(x + sin(a) * 13, y + 2, z + cos(a) * 13, L.hue, 5, 0.9, 18);
      }
      g.vfx.glow?.(h.x, h.y, h.z, L.hi, 7, 0.9, { grow: 0.4 });
      sfx(70, 1.3, 'sawtooth', 0.2, -24);
      sfx(410, 1.1, 'triangle', 0.12, 260);
      shake(0.8);
    },
  },
  // Down on the sun with his feet drawn up; and round he goes on it.
  tailwheel: {
    live(m, i) {
      // Fire off the end of his tail, all the way round.
      if (i.at < -0.05 || i.at > 0.5) return;
      const p = tipIn(m, mouth);
      for (const { R } of monsterEvents(m, 'tailfire', 120)) m.game.fx.emit(p.x + (R() - 0.5), p.y + (R() - 0.3), p.z + (R() - 0.5), (R() - 0.5) * 3, 1 + R() * 3, (R() - 0.5) * 3, [L.hi, L.hue, L.deep][(R() * 3) | 0], 0.14 + R() * 0.16, 0.5, -1);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      // The light off the end of it, all the way round in a quarter of a second.
      for (let k = 0; k < 8; k++) later(g, k * 0.034, () => {
        const a = yaw + PI + (k - 3) * (TAU / 8);
        edge(g, L, x, y + 0.9, z, a, s.r - 0.8, { sweep: 1.1, thick: 3.2, life: 0.32 });
        edge(g, GOLD, x, y + 1.3, z, a, s.r * 0.72, { sweep: 1, thick: 1.6, life: 0.24 });
        const d = s.r * 0.72;
        scatter(g, x + sin(a) * d, y + 0.5, z + cos(a) * d, GOLD.chips, 6, 7, 0.15, 0.8, 9, 3);
      });
      hoop(g, GOLD, x, y, z, s.r0, s.r, { secs: 0.26, n: 16, k: 0.7 });
      sfx(96, 0.7, 'sawtooth', 0.22, -50);
      sfx(300, 0.34, 'triangle', 0.12, -200);
      shake(0.8);
    },
  },
  // Up on his hind legs with both fans behind him like a sunrise; and down behind them.
  wingbeat: {
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const [cx, cz] = [cos(yaw), -sin(yaw)];
      // The air itself, five yards broad and three abreast, with everything that was on the floor in it.
      for (const w of [-6.4, -3.2, 0, 3.2, 6.4]) {
        const [ox, oz] = [x + cx * w, z + cz * w];
        lane(g, LOOKS.steam, ox, y, oz, yaw, 3.5, s.l, 3, { secs: 0.22, k: 0.42, tear: false });
        for (let k = 0; k < 3; k++) later(g, k * 0.06, () => edge(g, k % 2 ? GOLD : LOOKS.steam, ox + sin(yaw) * (3 + k * 4), y + 0.8 + k * 0.4, oz + cos(yaw) * (3 + k * 4), yaw, 2.8, { sweep: 1.5, thick: 0.9, life: 0.3 }));
      }
      for (const w of [-0.34, 0, 0.34]) gust(g, x, y, z, yaw + w, s.l, { chips: GOLD.chips, dust: GOLD.dust }, { wide: 0.6 });
      boom(g, GOLD, x + sin(yaw) * 5, y, z + cos(yaw) * 5, 3.6, { k: 0.8 });
      sfx(58, 0.8, 'sawtooth', 0.24, -30);
      sfx(190, 0.5, 'triangle', 0.14, -120);
      shake(0.9);
    },
  },
  // Wound as tight as he will go, and drawn out as long; and a note that shakes the works off their pins.
  fallingworks: {
    stage(put, at, { m }) {
      if (at < -0.62 || at > 0.98) return;
      const o = from(m);
      G.kit.spots('fallingworks', o.x, o.z, o.yaw).forEach((q, k) => {
        const u = clamp01((at + 0.62) / 0.62);
        const { make, r, lean } = WORKS[(k * 3 + (k > 3 ? 1 : 0)) % WORKS.length];
        const size = 1 - ease3(clamp01((at - 0.72) / 0.24));
        // Turning over as it comes, and heeled over in the floor where it stops.
        const turn = k * 1.7 + (1 - u) * (3 + (k % 3));
        // (It stands in what it has broken, by a hand's breadth, and goes from the top down.)
        const stands = (r * cos(lean) + 2.2 * Math.abs(sin(lean))) * U * LARGE - 0.12;
        put(`w${k}`, make, q.x, m.y + stands * size + 19 * (1 - u * u), q.z, { ry: turn, rx: lean + (1 - u) * 2.2 * (k % 2 ? 1 : -1), rz: at > 0 ? sin(at * 46 + k) * 0.04 * max(0, 1 - at * 4) : 0, s: LARGE * size });
      });
    },
    live(m, i) {
      if (i.at < -0.56 || i.at > 0) return;
      const g = m.game;
      for (const { R } of monsterEvents(m, 'roar', 16)) {
        const h = mouthIn(m, 4, mouth);
        g.vfx.ring(h.x, h.y + R() * 0.4, h.z, { color: R() < 0.5 ? L.hi : L.hue, r0: 0.6, r1: 7, life: 0.4, thick: 0.12, gain: 0.7 });
      }
      // Grit out of the roof over every mark.
      const o = from(m);
      const at = G.kit.spots('fallingworks', o.x, o.z, o.yaw);
      for (const { R } of monsterEvents(m, 'grit', 60)) {
        const q = at[(R() * at.length) | 0];
        g.fx.emit(q.x + (R() - 0.5) * 4, m.y + 11, q.z + (R() - 0.5) * 4, 0, -9 - R() * 6, 0, GOLD.chips[(R() * 3) | 0], 0.08 + R() * 0.08, 0.8, 8);
      }
    },
    strike(m, { g, marks, sfx, shake }) {
      marks.forEach((q, k) => later(g, (k % 3) * 0.02, () => {
        boom(g, GOLD, q.x, q.y, q.z, q.r, { k: 1, light: k % 3 ? 0 : 4 });
        g.vfx.plume(q.x, q.y + 0.1, q.z, { color: [GOLD.dust, L.dust], count: 7, spread: 1.6, out: 2.6, up: 1.4, size: 1.1, life: 1.2, grow: 2.2, alpha: 0.45, ring: true });
      }));
      sfx(46, 0.9, 'square', 0.24, -20);
      for (let k = 0; k < 6; k++) later(g, k * 0.05, () => sfx([523, 392, 659, 440, 330, 587][k], 0.5, 'triangle', 0.09, -40));
      shake(1);
    },
  },
};
MOVES.fallingworks.stage = (put, s, info) => moves.fallingworks.stage(put, s, info);

export default makeGrand('sunwyrm', {
  look: L,
  height: 5.9,
  rageText: 'THE MAINSPRING UNWINDS',
  flare: [0.34, 0.17, 0.02],
  build: buildAuronax,
  body: carvedBody({
    moves: MOVES, goes, gone: DONE.gone,
    dies(m, dt, u, tools) {
      goesDown(m, dt, u, tools);
      if (u < DONE.away || m.starred) return;
      m.starred = true;
      // What was in him, on its way up; and for a moment it is a star.
      const g = m.game;
      const p = sunIn(m, middle);
      tools.safe(() => {
        g.vfx.flash(p.x, p.y, p.z, L.hi, 6, 0.8, 24);
        for (let k = 0; k < 2; k++) g.vfx.ring(p.x, p.y, p.z, { color: k ? L.hue : L.hi, r0: 0.3, r1: 5 - k * 2, life: 0.9, thick: 0.12, delay: k * 0.14 });
        chime(g, 784, 0.1, 5);
      });
    },
  }),
  head: { fwd: 4, up: 4.3 },
  tones: { wyrmbite: [104, 0.5, 'sawtooth'], sunbreath: [66, 1.3, 'triangle'], tailwheel: [82, 0.8, 'sawtooth'], wingbeat: [52, 0.9, 'triangle'], fallingworks: [196, 1.3, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // The works are carved one at a time, while there is time.
    if (!m.stocked && Math.floor(clock(m) * 2) !== m.stockedAt) { m.stockedAt = Math.floor(clock(m) * 2); m.stocked = !readyThing(); }
    // Sparks up out of the coils of him, and more of them as he is roused.
    rise(m, L, sunIn(m, middle), { rate: i.enraged ? 34 : i.wind || i.hit ? 20 : 8, r: 1.7, up: 2.6, size: 0.12, life: 1, key: 'embers' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
