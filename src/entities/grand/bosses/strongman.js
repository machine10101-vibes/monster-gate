import { Group } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { hangForm } from '../../formRig.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { boom, chime, edge, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BOARDS, BULBS } from '../showPaint.js';
import { withStage } from '../specialStage.js';
import { stage } from '../specials/strongman.js';
import { BAR, BOLO_U as U, SHOT, strongmanForm } from '../strongmanForm.js';
import { DONE, MOVES, SHOTS, buildStrongman, letGo, roundAt, shotAt, sitsDown } from '../strongman.js';

/**
 * The Great Bolo, Strongest Man Alive (src/data/midCasBosses.js). Dropped in front of you; swung round him; six cannon shot, and where they come down; the
 * bull; and right up over his head, and let go.
 */
const KIT = GRAND_KITS.strongman.kit;
const { cos, max, PI, sin } = Math;
const DUST = BOARDS.dust;
const SCALE = 1.95;

let hung = null;
const shot = () => { const g = new Group(); (hung ||= hangForm(strongmanForm(), U)).joint(g, [0, 0, 0], 'shot'); return g; };
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
/** The one ball of it or the other, in the hall. */
const ball = (m, side) => { const o = m.model.parts.pole; return o.localToWorld(o.position.clone().set(0, side * BAR.at * U, 0)); };
const dust = (g, x, y, z, n, out, size = 0.7) => { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + x; g.vfx.puff(x + sin(a) * 0.5, y + 0.15, z + cos(a) * 0.5, sin(a) * out, 0.5, cos(a) * out, DUST, size, 0.9, { grow: 2.2, alpha: 0.4 }); } };
/** The boards, where somebody very large has just put a foot, or has just stopped. */
const stamps = (m, key, at, i, k = 1) => { const S = (m.stamped ||= {}); if (i.at < at) S[key] = false; else if (!S[key]) { S[key] = true; if (i.at < at + 0.2) { dust(m.game, m.x, m.y, m.z, 6, 1.6 * k, 0.5 * k); tone(m.game, 58, 0.2, 'square', 0.1 * k, -20); } } };

const moves = {
  barbelldrop: {
    live(m, i) {
      stamps(m, 'up', -0.32, i, 0.8);
      // And it rolls back to him.
      const L = letGo('barbelldrop', i.at);
      if (L && i.at > 0.34 && i.at < 0.86) for (const { R } of monsterEvents(m, 'rolls', 22)) { const q = ball(m, R() < 0.5 ? -1 : 1); m.game.vfx.puff(q.x, m.y + 0.15, q.z, 0, 0.3, 0, DUST, 0.34, 0.7, { grow: 2, alpha: 0.34 }); }
      if (i.at > 0.34 && i.at < 0.86) for (const _ of monsterEvents(m, 'rumbles', 9)) tone(m.game, 46, 0.12, 'square', 0.06, 6);
    },
    strike(m, { g, s, y, yaw, marks, sfx, shake }) {
      const at = marks[0];
      boom(g, BOARDS, at.x, y, at.z, s.r, { k: 1.1 });
      // Each end of it goes through the boards on its own account.
      for (const e of [-1, 1]) { const [ax, az] = [at.x + cos(yaw) * e * BAR.at * U * SCALE, at.z - sin(yaw) * e * BAR.at * U * SCALE]; g.vfx.crack(ax, az, 2, { life: 4 }); scatter(g, ax, y + 0.3, az, BOARDS.chips, 14, 6, 0.16, 1, 11, 5); dust(g, ax, y, az, 6, 2.6, 0.8); }
      thud(g, 38, 130, 0.3);
      sfx(620, 0.5, 'triangle', 0.14, -40);
      later(g, 0.2, () => { thud(g, 52, 170, 0.14); shake(0.3); });
      shake(0.8);
    },
  },
  giantswing: {
    live(m, i) {
      if (i.at > -0.24 && i.at < 0.66) for (const e of [-1, 1]) { const q = ball(m, e); for (const { R } of monsterEvents(m, `swings${e}`, 46)) m.game.fx.emit(q.x, q.y + (R() - 0.5) * 0.8, q.z, (R() - 0.5), (R() - 0.5), (R() - 0.5), R() < 0.3 ? BULBS.hi : DUST, 0.11, 0.35, 0); }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 9; k++) later(g, k * 0.07, () => {
        const a = yaw + roundAt(k * 0.07) + PI / 2;
        for (const e of [0, PI]) edge(g, k % 2 ? BULBS : BOARDS, x, y + 1.5, z, a + e, s.r, { sweep: 1.1, thick: 1.4, life: 0.22 });
        if (k % 2 === 0) dust(g, x + sin(a) * s.r * 0.6, y, z + cos(a) * s.r * 0.6, 3, 2, 0.6);
        if (k % 3 === 0) sfx(150 - 9 * k, 0.24, 'sawtooth', 0.14, 90);
      });
      g.vfx.ring(x, y + 0.12, z, { color: BOARDS.hue, r0: 1, r1: s.r, life: 0.5, thick: 0.24 });
      thud(g, 52, 120, 0.18);
      shake(0.5);
    },
  },
  cannonballs: {
    stage(put, s, { m }) {
      const w = from(m);
      const [c, n] = [cos(w.yaw), sin(w.yaw)];
      for (let i = 0; i < SHOTS; i++) {
        const o = shotAt(i, s);
        if (o) { const [a, b] = [o.x * U * SCALE, o.z * U * SCALE]; put(`shot${i}`, shot, w.x + a * c + b * n, m.y + o.y * U * SCALE, w.z - a * n + b * c, { s: o.s * SCALE, rx: s * 9 + i, rz: i }); }
      }
      if (s < -0.34 || s > 1.3) return;
      KIT.spots('cannonballs', w.x, w.z, w.yaw).forEach((q, i) => {
        const at = i * 0.02;
        const u = (s - at + 0.34) / 0.34;
        if (u <= 0) return;
        const y = m.game.world.heightAt(q.x, q.z) + SHOT * U * 2.6 * 0.72;
        const hop = s > at ? 0.9 * max(0, sin(PI * Math.min(1, (s - at) / 0.26))) : 0;
        put(`down${i}`, shot, q.x, (u < 1 ? y + 15 * (1 - u * u) : y + hop) - 0.7 * ramp(1, 1.3, s), q.z, { s: 2.6, rx: u < 1 ? s * 8 : 0, rz: i });
      });
    },
    live(m, i) {
      if (i.at > -1.05 && i.at < -0.4) for (const _ of monsterEvents(m, 'catches', 11)) tone(m.game, 210 + 30 * ((m.caught = ((m.caught || 0) + 1) % 4)), 0.08, 'square', 0.05, -40);
      stamps(m, 'threw', -0.38, i, 0.7);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('cannonballs', x, z, yaw).forEach((q, i) => later(g, 0.02 * i, () => {
        boom(g, BOARDS, q.x, y, q.z, s.r, { k: 0.7, light: i < 2 ? 3 : 0 });
        scatter(g, q.x, y + 0.3, q.z, BOARDS.chips, 8, 5, 0.14, 0.9, 11, 5);
        sfx(66 + 9 * i, 0.3, 'square', 0.14, -30);
      }));
      thud(g, 46, 150, 0.22);
      shake(0.6);
    },
  },
  bullcharge: {
    live(m, i) {
      stamps(m, 'paws1', -0.66, i, 0.8);
      stamps(m, 'paws2', -0.36, i, 0.9);
      // Steam, and it is not from the calliope.
      if (i.at > -0.95 && i.at < -0.05) for (const { R } of monsterEvents(m, 'snorts', 16)) { const h = m.model.parts.head; const q = h.localToWorld(h.position.clone().set(0, 3.4 * U, 6 * U)); const e = R() < 0.5 ? -1 : 1; m.game.vfx.puff(q.x, q.y, q.z, sin(m.yaw) * 1.6 + cos(m.yaw) * e, -0.5, cos(m.yaw) * 1.6 - sin(m.yaw) * e, 0xe8e4dc, 0.2, 0.5, { grow: 2.4, alpha: 0.5 }); }
      if (i.at > 0 && i.at < 0.6) for (const { R } of monsterEvents(m, 'pounds', 40)) m.game.vfx.puff(m.x + (R() - 0.5) * 2, m.y + 0.2, m.z + (R() - 0.5) * 2, (R() - 0.5) * 2, 0.6, (R() - 0.5) * 2, DUST, 0.6, 0.9, { grow: 2.2, alpha: 0.4 });
      stamps(m, 'stops', 0.66, i, 1.5);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, BOARDS, x, y, z, yaw, 1, s.l, s.w, { secs: 0.5, k: 0.6 });
      for (let k = 0; k < 6; k++) later(g, k * 0.08, () => sfx(70 - 3 * k, 0.12, 'square', 0.15, -24));
      tone(g, 120, 0.6, 'sawtooth', 0.14, 90);
      shake(0.6);
    },
  },
  deadlift: {
    live(m, i) {
      if (i.at > -0.8 && i.at < -0.14) rise(m, BOARDS, i.point(0, 0.1), { rate: 26, r: 1.8, up: 1.4, key: 'strains' });
      stamps(m, 'jerks', -0.28, i, 1.1);
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (const e of [-1, 1]) { const [ax, az] = [x + cos(yaw) * e * BAR.at * U * SCALE + sin(yaw) * 1.4, z - sin(yaw) * e * BAR.at * U * SCALE + cos(yaw) * 1.4]; g.vfx.crack(ax, az, 2, { life: 4 }); dust(g, ax, y, az, 6, 2.4, 0.8); }
      hoop(g, BOARDS, x, y, z, s.r0, s.r, { secs: 0.2, n: 14, k: 0.8 });
      // And the boards jump, in rings, outwards.
      for (let k = 0; k < 4; k++) later(g, k * 0.06, () => { const r = s.r0 + ((k + 0.5) / 4) * (s.r - s.r0); for (let j = 0; j < 10; j++) { const a = ((j + k * 0.5) / 10) * PI * 2; scatter(g, x + sin(a) * r, y + 0.2, z + cos(a) * r, BOARDS.chips, 4, 1.4, 0.2, 0.8, 11, 6); } });
      thud(g, 34, 120, 0.32);
      sfx(540, 0.6, 'triangle', 0.14, -30);
      shake(1);
    },
  },
};

/** He hears it, from wherever it is. */
function hears(m, u) {
  const S = (m.heard ||= {});
  const at = (k, when, fn) => { if (u >= when && !S[k]) { S[k] = true; fn(); } };
  const g = m.game;
  at('falls', DONE.lands, () => { dust(g, m.x - sin(m.yaw) * 0.9, m.y, m.z - cos(m.yaw) * 0.9, 9, 2.2, 0.8); thud(g, 40, 120, 0.2); g.shake?.(0.3); });
  at('rings', DONE.rings, () => { chime(g, 880, 0.14, 3); g.vfx.ring(m.x, m.y + 7, m.z, { axis: 'cam', color: BULBS.hi, r0: 0.3, r1: 3, life: 0.7, thick: 0.12 }); g.vfx.flash(m.x, m.y + 6, m.z, BULBS.hue, 4, 0.5, 14); scatter(g, m.x, m.y + 6.4, m.z, [BULBS.hi, BULBS.hue], 26, 3, 0.1, 1.6, 2, 0.5); });
}

export default makeGrand('strongman', {
  look: BOARDS,
  height: 2.7,
  rageText: 'BOLO HAS STOPPED SMILING',
  build: buildStrongman,
  body: withStage(fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: (m, dt, u) => { sitsDown(m, dt, u); hears(m, u); }, gone: DONE.gone }), stage),
  tones: { barbelldrop: [110, 0.8, 'sawtooth'], giantswing: [150, 0.9, 'sawtooth'], cannonballs: [300, 0.3, 'triangle'], bullcharge: [90, 1, 'sawtooth'], deadlift: [80, 1, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    if (i.enraged) rise(m, BULBS, i.point(0, 0.3), { rate: 14, r: 1.2, up: 1.8 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
