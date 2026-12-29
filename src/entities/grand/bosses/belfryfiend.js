import { Euler, Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { monsterEvents } from '../../monsterDice.js';
import { hangForm } from '../../formRig.js';
import { makeGrand } from '../brain.js';
import { fighterBody } from '../fighterBody.js';
import { LOOKS, boom, edge, gather, hoop, lane, later, scatter, thud, tone } from '../looks.js';
import { DONE, MOVES, buildNoctharyx, endsAsCut } from '../noctharyx.js';
import { NOCT_U as U, TUMBLED, noctharyxForm, towerForm } from '../noctharyxForm.js';

/**
 * Noctharyx, the Belfry Fiend (src/data/grandBosses.js). It rakes with one hand and then the other; it gets up on the
 * air and comes down the length of the tower bell first; it hits its own bell with its fist, and the sound of that is
 * out by the walls before it is loud underneath; it beats its wings, and what comes off them is slate; and it puts its
 * head back and calls, and the tower, which it is part of, lets go of some of itself. Its body is in
 * src/entities/grand/noctharyxForm.js, and how it goes in src/entities/grand/noctharyx.js.
 */
const KIT = GRAND_KITS.belfryfiend.kit;
const L = LOOKS.stone;
const BRONZE = LOOKS.bell;
const { sin, cos, floor, max, min, PI } = Math;
const clamp01 = (v) => max(0, min(1, v));
const smooth = (v) => v * v * (3 - 2 * v);
const lerp = (a, b, k) => a + (b - a) * k;
/** Where the attack was aimed when it began it. */
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };

/** The carved pieces that are the hall's, each once. */
const lit = () => new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const piece = (form, id) => () => { const g = new Group(); hangForm(form(), U, undefined, lit()).joint(g, [0, 0, 0], id); return g; };
const slate = piece(noctharyxForm, 'slate');

/** What comes down, and how each comes to lie: on which side of itself, and how far under the middle of it that is. */
const LAID = { ashlar: [0, 0.1], capital: [1.36, 0.3], pinnacle: [1.42, -0.2], foil: [1.5, 0.08], boss: [PI, 0.12], voussoir: [0.06, 0.05], brother: [0.12, -0.42] };
const BIG = 1.9;
/** How far under the middle of it the lowest of it is, turned by (rx, rz). */
const lows = new Map();
function lowOf(id, rx, rz) {
  const key = `${id},${rx},${rz}`;
  if (!lows.has(key)) {
    const q = new Quaternion().setFromEuler(new Euler(rx, 0, rz, 'YXZ'));
    const v = new Vector3();
    let low = 0;
    for (const g of Object.values(towerForm().geos[id])) if (g) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) low = min(low, v.fromBufferAttribute(a, i).applyQuaternion(q).y); }
    lows.set(key, -low);
  }
  return lows.get(key);
}
const BLOCKS = TUMBLED.map((id) => ({ id, make: piece(towerForm, id), rx: LAID[id][0], rz: LAID[id][1] }));

/** What a wing's worth of slates does: `i` of 18, half of them to a beat, six down each of three lanes. */
const BEAT = 0.34;
const SPEED = 46;
function slateIn(m, i, s) {
  const o = from(m);
  const k = KIT.skills.stonegale;
  const t = s - (i < 9 ? 0 : BEAT) - floor((i % 9) / 3) * 0.035;
  if (t < 0) return null;
  const a = KIT.lines('stonegale', o.yaw)[i % 3];
  // Each comes down somewhere of its own, on its edge, and stands there.
  const land = lerp(5, k.l - 0.6, ((i * 5 + 2) % 18) / 17);
  const off = (((i * 7) % 5) / 4 - 0.5) * (k.w * 0.66);
  const f = clamp01(t / (land / SPEED));
  const d = lerp(2, land, f);
  return { x: o.x + sin(a) * d + cos(a) * off * f, z: o.z + cos(a) * d - sin(a) * off * f, a, f, t, land };
}

const moves = {
  // One hand, and as that is noticed the other.
  talons: {
    strike(m, { g, yaw, marks: [q], point, sfx, shake }) {
      const at = point(0.3, 0.7);
      for (const k of [0, 1]) later(g, k * 0.15, () => {
        for (const j of [0, 1, 2]) edge(g, L, at.x, at.y + 1 - j * 0.62, at.z, yaw + (k ? 0.24 : -0.24), 6 - j * 0.3, { sweep: 1.9, thick: 0.5, life: 0.22 });
        scatter(g, q.x, q.y + 1, q.z, L.chips, 10, 6, 0.12, 0.6, 9, 3);
        sfx(k ? 520 : 640, 0.18, 'sawtooth', 0.09, -380);
      });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.8 });
      thud(g, 58, 420, 0.18);
      shake(0.44);
    },
  },
  // Down on its hams, and up; it turns over at the top; and the bell gets there first.
  belldive: {
    live(m, i) {
      if (i.at < -0.42) gather(m, L, i.point(0, 0.2), { rate: 14, r: 3 });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const o = from(m);
      lane(g, L, o.x, y, o.z, o.yaw ?? yaw, 1.6, s.l, s.w, { secs: 0.24, k: 0.8 });
      boom(g, L, x, y, z, s.w * 0.6, { k: 1.1 });
      thud(g, 36, 260, 0.28);
      sfx(330, 0.8, 'triangle', 0.14, -30);
      sfx(660, 0.4, 'sine', 0.06, -20);
      shake(0.8);
    },
  },
  // It holds the bell off its breast with the one hand, and with the other hits it.
  toll: {
    live(m, i) {
      if (i.at < -0.1) gather(m, BRONZE, i.point(0.42, 1.38), { rate: 16, r: 1.8, size: 0.09 });
    },
    strike(m, { g, s, x, y, z, point, sfx, shake }) {
      const at = point(0.42, 1.38);
      scatter(g, at.x, at.y, at.z, [BRONZE.hi, 0xffffff, BRONZE.hue], 22, 6, 0.1, 0.5, 5, 2);
      for (let k = 0; k < 3; k++) later(g, k * 0.13, () => { g.vfx.ring(x, at.y - k * 0.8, z, { color: k ? BRONZE.hue : BRONZE.hi, r0: 0.8, r1: s.r - k * 1.6, life: 0.44, thick: 0.12 }); });
      hoop(g, BRONZE, x, y, z, s.r0, s.r, { secs: 0.24, n: 16, k: 0.7, heave: true });
      // Cracked: two notes that ought to be one.
      sfx(196, 1.8, 'triangle', 0.22, -4);
      sfx(208, 1.7, 'sine', 0.16, -2);
      sfx(98, 2, 'sine', 0.2, -1);
      later(g, 0.02, () => tone(g, 588, 0.6, 'square', 0.03, -30));
      thud(g, 52, 700, 0.14);
      shake(0.62);
    },
  },
  // Its wings go back as far as they will, and come round, and again; and there is that much less of them.
  stonegale: {
    stage(put, s, { m }) {
      if (s < -0.04 || s > 1.4) return;
      for (let i = 0; i < 18; i++) {
        const q = slateIn(m, i, s);
        if (!q) continue;
        const { f, t, a } = q;
        const S = 2.3;
        const lies = f >= 1;
        const gone = smooth(clamp01((s - 1.05 - (i % 6) * 0.03) / 0.2));
        // It hangs from its nail; stuck in, that end of it is up.
        const tip = lies ? 0.24 + (i % 4) * 0.12 : 1.4;
        const y = m.game.world.heightAt(q.x, q.z) + (lies ? 5.3 * U * S * (1 - gone) + 0.02 : lerp(3.6, 5.3 * U * S, f * f));
        put(`slate${i}`, slate, q.x, y, q.z, { ry: a + (lies ? ((i % 5) - 2) * 0.5 : 0), rx: lies ? -tip : t * 24 + i, rz: lies ? ((i % 3) - 1) * 0.16 : 0, s: S * max(0.002, 1 - gone) });
      }
    },
    strike(m, { g, s, x, y, z, lines, point, shake }) {
      for (const [k, wait] of [0, BEAT].entries()) later(g, wait, () => {
        lines.forEach((a) => lane(g, L, x, y, z, a, 2.2, s.l, s.w, { secs: 0.24, k: k ? 0.3 : 0.5, tear: false, streak: !k }));
        const at = point(0.5, 1);
        scatter(g, at.x, at.y, at.z, L.chips, 18, 9, 0.13, 0.7, 6, 2);
        tone(g, 150, 0.36, 'sawtooth', 0.1, -90);
        for (let j = 0; j < 5; j++) later(g, 0.1 + j * 0.03, () => tone(g, 1300 + (j % 3) * 260, 0.05, 'triangle', 0.05, -400));
        thud(g, 70, 240, 0.12);
        shake(k ? 0.24 : 0.42);
      });
    },
  },
  // Head back, wings up, and a note no bell has; then both fists on the floor, and the roof has heard.
  masonry: {
    live(m, i) {
      // Dust comes down first, out of the joints of the vault.
      if (i.at < -0.9 || i.at > 0) return;
      const o = from(m);
      const at = KIT.spots('masonry', o.x, o.z, o.yaw);
      for (const { R } of monsterEvents(m, 'mortar', 60)) {
        const q = at[min(at.length - 1, (R() * at.length) | 0)];
        m.game.fx.emit(q.x + (R() - 0.5) * 2, m.y + 7 + R() * 2, q.z + (R() - 0.5) * 2, 0, -2 - R() * 2, 0, R() < 0.5 ? 0xb8b09a : L.hue, 0.09 + R() * 0.1, 0.8, 7);
      }
    },
    stage(put, s, { m }) {
      const o = from(m);
      KIT.spots('masonry', o.x, o.z, o.yaw).forEach((q, i) => {
        const b = BLOCKS[i % BLOCKS.length];
        const t0 = -0.42 - (i % 3) * 0.04;
        if (s < t0 || s > 1.45) return;
        const f = clamp01(s / t0);
        // It comes down turning, and is on the side it lies on as it gets there; it gets a little off the floor again; and it goes to dust.
        const hop = s > 0 && s < 0.22 ? 0.26 * sin((s / 0.22) * PI) : 0;
        const k = 1 - smooth(clamp01((s - 1.0 - (i % 3) * 0.05) / 0.32));
        const size = BIG * max(0.002, k);
        const y = m.game.world.heightAt(q.x, q.z) + lowOf(b.id, b.rx, b.rz) * size + 13 * f ** 1.4 + hop + (s < 0 ? 1.4 * U * 16 * min(1, f * 6) : 0);
        put(`fallen${i}`, b.make, q.x, y, q.z, { ry: o.yaw + i * 2.3, rx: b.rx + 2.6 * f, rz: b.rz + (i % 2 ? 1 : -1) * 1.8 * f, s: size });
      });
    },
    strike(m, { g, marks, point, sfx, shake }) {
      marks.forEach((q, i) => later(g, i * 0.02, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: i ? 0 : 4 });
        g.fx.dust(q.x, q.y, q.z, 5, 2.6, L.dust);
      }));
      const at = point(0.7, 0.1);
      g.vfx.ring(at.x, at.y + 0.2, at.z, { color: L.hi, r0: 0.6, r1: 4, life: 0.34, thick: 0.18 });
      thud(g, 34, 140, 0.3);
      for (let k = 0; k < 6; k++) later(g, 0.03 + k * 0.06, () => sfx(110 - (k % 3) * 18, 0.16, 'square', 0.1, -50));
      shake(0.78);
    },
  },
};

export default makeGrand('belfryfiend', {
  look: L,
  height: 2.5,
  rageText: 'THE TOWER ANSWERS IT',
  flare: [0.16, 0.13, 0.08],
  build: buildNoctharyx,
  body: fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: endsAsCut, gone: DONE.gone }),
  tones: { talons: [480, 0.3, 'sawtooth'], belldive: [130, 0.6, 'sawtooth'], toll: [98, 0.9, 'sine'], stonegale: [170, 0.7, 'sawtooth'], masonry: [740, 0.9, 'sawtooth'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
