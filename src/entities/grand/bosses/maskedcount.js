import { Group, MeshBasicMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { clamp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, chime, gather, lane, later, rise, scatter, thud } from '../looks.js';
import { DONE, MOVES, buildVey, guestAt, letsGo, spinOf } from '../vey.js';
import { GUEST, RAPIER, VEY_U as U, veyForm } from '../veyForm.js';

/**
 * Lucent Vey, the Count of Masks, in the ballroom of Castle Sangrave (src/data/grandBosses.js): a slender duellist who has not sat down since the music
 * stopped. Each attack is a figure of the dance: it has an opening, a step and an end, and he holds the end. Five cuts from the one side of the room to the other; a hand to his
 * heart, and he is not fifteen paces off; twice round, with four couples; his face covered, and four more of him who have all drawn; and a bow.
 */
const W = LOOKS.waltz;
const S = LOOKS.silver;
const ROSE = LOOKS.rose;
const KIT = GRAND_KITS.maskedcount.kit;
const SK = KIT.skills;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
/** Where a blow of his was laid out from. */
const from = (m) => { const at = m.windAt || { x: m.x, z: m.z, yaw: m.yaw }; return [at.x, at.z, at.yaw]; };
const beside = (x, z, yaw, ahead, out) => ({ x: x + sin(yaw) * ahead + cos(yaw) * out, z: z + cos(yaw) * ahead - sin(yaw) * out });

/** What is the ballroom's and not his own, each carved once. */
let hung = null;
const piece = (id) => () => { const g = new Group(); (hung ||= hangForm(veyForm(), U, undefined, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }))).joint(g, [0, 0, 0], id); return g; };
const guest = piece('guest');
const rapier = piece('rapier');
/** A blade with nobody to hold it lies with its point along z when it is stood as `rx` 0 here. */
const LEVEL = PI / 2;

const V = new Vector3();
/** Those he has called up, in their gowns: each comes up out of the floor to the face that is waiting for it. */
function guests(put, m, blow, s, drawn) {
  const size = m.baseScale || 1;
  for (let n = 0; n < 4; n++) {
    const q = guestAt(m, blow, n, s);
    if (q.gown < 0.02) continue;
    const wide = 0.25 + 0.75 * q.gown;
    put(`guest${n}`, guest, q.x, q.y, q.z, { ry: q.ry, rx: q.rx, sx: size * wide, sy: size * q.gown, sz: size * wide });
    if (!drawn || q.gown < 0.5) continue;
    // What it has in its glove, which is his: up; and then all of them at once.
    V.set(GUEST.hand[0] * wide, GUEST.hand[1] * q.gown, GUEST.hand[2] * wide).multiplyScalar(U * size).applyAxisAngle(X, q.rx).applyAxisAngle(Y, q.ry);
    put(`drawn${n}`, rapier, q.x + V.x, q.y + V.y, q.z + V.z, { ry: q.ry, rx: 0.3 + (LEVEL - 0.1) * clamp((s + 0.13) / 0.13, 0, 1), s: size * min(1, (q.gown - 0.5) * 3) });
  }
}
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

const moves = {
  // A salute; and out of the salute five cuts from one side of the room to the other, each a finger's breadth from the last.
  flourish: {
    stage(put, s, { m }) {
      // The other four, and one more for the look of it, going out along the lines one after another.
      const [x, z, yaw] = from(m);
      KIT.lines('flourish', yaw).forEach((a, n) => {
        const t = (s - n * 0.035) / 0.32;
        if (t <= 0 || t >= 1) return;
        const d = 1.4 + (SK.flourish.l - 3.4) * (1 - (1 - t) ** 2.2);
        put(`thrown${n}`, rapier, x + sin(a) * d, m.y + 1.6 - t * 0.6, z + cos(a) * d, { ry: a, rx: LEVEL + 0.06, rz: 0, s: 1.7 * (1 - t ** 6) });
      });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, n) => {
        lane(g, n % 2 ? ROSE : W, x, y, z, a, 1, s.l, s.w, { secs: 0.16, step: 0.02, k: 0.35, tear: false });
        later(g, n * 0.035, () => {
          const at = (d, up) => ({ x: x + sin(a) * d, y: y + up, z: z + cos(a) * d });
          g.vfx.streak(at(1.2, 1.5), at(s.l, 0.9), { color: S.hi, width: 0.22, life: 0.3 });
          g.vfx.slashArc(at(s.l * 0.5, 0).x, y + 1.2, at(s.l * 0.5, 0).z, a, { radius: 2.4, thick: 0.6, sweep: 1.7, color: W.hue, hot: 0xffffff, tilt: n % 2 ? 0.6 : -0.6, flip: n % 2 ? 1 : -1, life: 0.24 });
          sfx(1200 + n * 170, 0.1, 'triangle', 0.09, -300);
        });
      });
      thud(g, 90, 1500, 0.12);
      shake(0.3);
    },
  },

  // He puts his hand to his heart, fifteen paces off, and then he is not fifteen paces off.
  compliment: {
    live(m, i) { if (i.at < 0) gather(m, S, i.point(1.3, 1.1, 0.2), { rate: 24, r: 1.6 }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const at = (d, up, out = 0) => { const q = beside(x, z, yaw, d, out); return { x: q.x, y: y + up, z: q.z }; };
      lane(g, W, x, y, z, yaw, 0.5, s.l, s.w, { secs: 0.12, k: 0.6, tear: false });
      g.vfx.streak(at(0.6, 1.3), at(s.l, 1.3), { color: 0xffffff, width: 0.5, life: 0.3 });
      for (const k of [-1, 1]) g.vfx.streak(at(1, 1.1, k * 0.7), at(s.l - 1.6, 1.25, k * 0.3), { color: ROSE.hue, width: 0.16, life: 0.4 });
      const e = at(s.l - 0.8, 1.3);
      g.vfx.flash(e.x, e.y, e.z, S.hue, 5, 0.18, 12);
      g.vfx.sparks(e.x, e.y, e.z, [0xffffff, S.hue, ROSE.hue], 22, 6, 0.1, 0.5, 6, 2, 0.5);
      sfx(1800, 0.3, 'triangle', 0.14, -900);
      // The blade of it, after.
      later(g, 0.08, () => { for (let k = 0; k < 4; k++) later(g, k * 0.09, () => sfx(2300, 0.09, 'sine', 0.05 - k * 0.01, -120)); });
      thud(g, 110, 1900, 0.16);
      shake(0.4);
    },
  },

  // May he? He turns, and turns, and four couples with him; and whoever is in the way has been danced with.
  waltz: {
    stage(put, s, { m }) { guests(put, m, 'waltz', s); },
    live(m, i) { const q = KIT.blastAt('waltz', ...from(m)); if (i.at < 0.5) rise(m, W, { x: q.x, y: m.y + 0.2, z: q.z }, { rate: 26, r: SK.waltz.r * 0.9, up: 1.4 }); },
    strike(m, { g, marks: [q], yaw, sfx, shake }) {
      boom(g, W, q.x, q.y, q.z, q.r, { k: 0.8, crack: false });
      for (let n = 0; n < 6; n++) later(g, n * 0.06, () => {
        const a = yaw + n * 2.1;
        g.vfx.slashArc(q.x, q.y + 0.7 + (n % 3) * 0.6, q.z, a, { radius: q.r * (0.62 + (n % 3) * 0.17), thick: 1.3, sweep: 2.8, color: n % 2 ? ROSE.hue : S.hue, hot: 0xffffff, tilt: (n % 2 ? 1 : -1) * 0.16, flip: 1, life: 0.3 });
        // One, two, three.
        sfx([392, 587, 587][n % 3], 0.16, 'triangle', n % 3 ? 0.07 : 0.13, 0);
      });
      scatter(g, q.x, q.y + 1.4, q.z, [ROSE.hue, 0xffffff, ROSE.hi], 26, 5, 0.12, 1.1, 2.4, 3.4);
      thud(g, 70, 700, 0.16);
      shake(0.45);
    },
  },

  // He covers his face. When he takes the hand away there are four more of him, and they have all drawn.
  everymask: {
    stage(put, s, { m }) { guests(put, m, 'everymask', s, true); },
    live(m, i) { if (i.at < 0) KIT.spots('everymask', ...from(m)).forEach((q, n) => rise(m, n % 2 ? ROSE : S, { x: q.x, y: m.y + 0.1, z: q.z }, { rate: 9, r: q.r * 0.8, up: 1.4, key: `e${n}` })); },
    strike(m, { g, marks, yaw, sfx, shake }) {
      marks.forEach((q, n) => later(g, n * 0.03, () => {
        boom(g, n % 2 ? ROSE : W, q.x, q.y, q.z, q.r, { k: 0.7, light: 3 });
        for (const k of [-1, 1]) g.vfx.slashArc(q.x, q.y + 1.1, q.z, yaw + [1.4, -1.4, PI, 0][n % 4], { radius: q.r * 0.9, thick: 0.9, sweep: 2.4, color: S.hue, hot: 0xffffff, tilt: k * 0.7, flip: k, life: 0.26 });
        sfx([784, 659, 523, 440][n], 0.3, 'triangle', 0.1, -120);
      }));
      thud(g, 60, 900, 0.18);
      shake(0.5);
    },
  },

  // Up on his toes with both arms over him, for the applause; and the bow. Everything the sweep of his arm goes over is cut.
  lastbow: {
    stage(put, s, { m, windS }) {
      // Eight blades stand round the floor on their points, and lie down with him, and go the whole way round.
      const [x, z, yaw] = from(m);
      const { r0, r } = SK.lastbow;
      const up = clamp((s + windS * 0.85) / (windS * 0.45), 0, 1);
      const gone = clamp((s - 0.55) / 0.3, 0, 1);
      if (up <= 0 || gone >= 1) return;
      const down = clamp((s + 0.14) / 0.14, 0, 1);
      const size = 3.6 * min(1, up * 1.4) * (1 - gone);
      const turn = s < 0 ? 0.5 * clamp(1 + s / windS, 0, 1) : 0.5 + 3 * (1 - (1 - clamp(s / 0.6, 0, 1)) ** 2);
      for (let n = 0; n < 8; n++) {
        const a = yaw + (n / 8) * TAU + turn;
        const d = r0 + (r - r0) * (0.44 - 0.24 * down);
        put(`blade${n}`, rapier, x + sin(a) * d, m.y + 0.8 + ((RAPIER.tip * U * size + 0.1) - 0.8) * up * (2 - up) * (1 - down), z + cos(a) * d, { ry: a, rx: PI - LEVEL * down, s: max(0.002, size) });
      }
    },
    live(m, i) { if (i.at < 0.6) rise(m, ROSE, { x: m.x, y: m.y + 0.1, z: m.z }, { rate: 14, r: SK.lastbow.r0 * 0.9, up: 1.1, key: 'safe' }); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (const [r, L] of [[s.r0, S], [s.r, ROSE]]) g.vfx.ring(x, y + 0.14, z, { color: L.hue, r0: r - 0.2, r1: r + 0.2, life: 0.6, thick: 0.2 });
      for (let n = 0; n < 9; n++) later(g, (n % 3) * 0.07, () => {
        const a = yaw + n * (TAU / 9) * 2;
        const R = s.r0 + (s.r - s.r0) * [0.36, 0.68, 0.98][n % 3];
        g.vfx.slashArc(x, y + 0.7 + (n % 3) * 0.24, z, a, { radius: R, thick: 1.9, sweep: 2.5, color: n % 2 ? ROSE.hue : S.hue, hot: 0xffffff, flip: -1, life: 0.36 });
      });
      for (let n = 0; n < 12; n++) { const a = yaw + (n / 12) * TAU; const d = (s.r0 + s.r) / 2; scatter(g, x + sin(a) * d, y + 0.8, z + cos(a) * d, [ROSE.hue, 0xffffff, ROSE.deep], 5, 3, 0.12, 0.9, 3, 2.4); }
      chime(g, 523, 0.12, 4);
      sfx(1500, 0.5, 'triangle', 0.12, -1100);
      thud(g, 60, 1200, 0.16);
      shake(0.45);
    },
  },
};

const body = fighterBody({
  moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])),
  dies(m, dt, u, tools) {
    letsGo(m, dt, u, tools);
    const g = m.game;
    // Steel into a dance floor; and then there is a heap of very good tailoring.
    if (u > DONE.stands[1] && !m.stood) { m.stood = true; g.vfx.sparks(m.x, m.y + 0.2, m.z, [S.hi, 0xffffff], 8, 3, 0.07, 0.4, 8, 3); thud(g, 120, 1400, 0.14); chime(g, 784, 0.09, 2); }
    if (u > DONE.falls[1] && !m.felled) {
      m.felled = true;
      scatter(g, m.x, m.y + 0.5, m.z, [ROSE.hue, 0xffffff, ROSE.deep], 26, 3.4, 0.12, 1.4, 2.4, 3);
      thud(g, 80, 300, 0.12);
      for (let k = 0; k < 7; k++) later(g, 0.7 + k * 0.17, () => chime(g, [784, 659, 587, 523, 440, 392, 330][k], 0.05, 1));
    }
  },
  gone: DONE.gone,
});

export default makeGrand('maskedcount', {
  look: W,
  height: 2.6,
  rageText: 'THE NEXT ONE IS FASTER',
  pal: { tele: 0xff5a70, arc: { color: S.hue, hot: 0xffffff } },
  build: buildVey,
  // All of him goes round: the game turns the whole.
  body: { ...body, pose: (p, info, m) => ({ ...body.pose(p, info, m), spin: spinOf(m) }) },
  tones: { flourish: [988, 0.5, 'triangle'], compliment: [784, 0.5, 'triangle'], waltz: [392, 0.8, 'triangle'], everymask: [330, 0.8, 'sine'], lastbow: [523, 0.9, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    // Petals. Nobody has ever found where he keeps them.
    for (const { R } of monsterEvents(m, 'petal', i.enraged ? 9 : 3)) {
      const q = i.point((R() - 0.5) * 1.2, 0.9 + R() * 0.7, (R() - 0.5) * 1.2);
      i.g.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 1.2, 0.3 + R() * 0.5, (R() - 0.5) * 1.2, [ROSE.hue, 0xffffff, ROSE.deep][(R() * 3) | 0], 0.1, 1.5, 1.1);
    }
    if (i.enraged) rise(m, ROSE, i.point(0, 0.2), { rate: 14, r: 0.9, up: 1.6, key: 'wrath' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
