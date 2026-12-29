import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { crater, shock } from '../../impactFx.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, drip, edge, gather, hoop, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { ANSWER, DONE, INK, MOVES, STROKES, THERE, buildSkathrix, goes, goesDown, gone, stingIn, surfacing } from '../skathrix.js';
import { SKATHRIX, SKATHRIX_U as U, skathrixThings } from '../skathrixForm.js';

/**
 * Skathrix, the Midnight Sting (src/data/grandBosses.js). The sting comes down a good way in front of it, over its own head; what stands closer it
 * takes between its shears. It sets its tail up like a mast and whips three jets of venom off the end of it; it lies low and takes the tail right
 * round; and it goes down through the floor with nothing showing but the star, and comes up where the star stops. Its body is in
 * src/entities/grand/skathrixForm.js, and how it goes in src/entities/grand/skathrix.js.
 */
const L = { ...LOOKS.venom, hi: 0xeadcff, hue: 0xb070ff, deep: 0x4a1c7a, chips: [0xb070ff, 0x2a3e80, 0x1c2a5e], dust: 0x6c78a0, mark: 0x120826 };
const B = GRAND_BOSSES.midnightsting;
const SK = B.skills;
const { kit } = GRAND_KITS.midnightsting;
const { sin, cos, max, min, PI } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };
const at = new THREE.Vector3();
/** Where the point of its sting is. */
const point = (m) => { const { x, y, z } = stingIn(m, at); return { x, y, z }; };
/** The floor as it comes up through it. */
const heavedFloor = () => {
  const { mat, joint } = hangForm(skathrixThings(), U, undefined, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const root = new THREE.Group();
  joint(root, [0, 0, 0], 'heap');
  return Object.assign(root, { mat });
};

/** What each of its attacks does to the hall. */
const moves = {
  // Back on its legs with the tail wound up behind it like a spring; and over its head, to the floor.
  sting: {
    live(m, i) {
      if (i.hit) return;
      const q = kit.blastAt('sting', m.x, m.z, m.yaw);
      gather(m, L, { x: q.x, y: m.y + 0.4, z: q.z }, { rate: 26, r: SK.sting.r, size: 0.1, key: 'pool' });
      drip(m, L, point(m), { rate: 34, r: 0.12, size: 0.13, key: 'bead' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1, light: 6 });
      shock(g, q.x, y + 0.06, q.z, L.hue, q.r * 1.3);
      for (let k = 0; k < 8; k++) {
        // It goes in under the floor and out from there like the rays of a star.
        const a = m.yaw + (k / 8) * TAU;
        g.vfx.streak({ x: q.x, y: y + 0.12, z: q.z }, { x: q.x + sin(a) * q.r * (k % 2 ? 0.7 : 1.05), y: y + 0.08, z: q.z + cos(a) * q.r * (k % 2 ? 0.7 : 1.05) }, { color: k % 2 ? L.hue : L.hi, width: 0.24, life: 0.5 });
      }
      thud(g, 48, 260, 0.24);
      sfx(1500, 0.3, 'triangle', 0.09, -1100);
      later(g, 0.12, () => sfx(300, 0.7, 'sawtooth', 0.05, -120));
      shake(0.66);
    },
  },
  // The tail out of the way, both arms as wide as they go and the shears wide on the ends of them.
  pincers: {
    strike(m, { g, s, x, y, z, yaw, marks: [q], sfx, shake }) {
      const hit = kit.blastAt('pincers', x, z, yaw);
      for (const k of [-1, 1]) edge(g, L, x + sin(yaw) * 1.4, y + 1.3 + k * 0.16, z + cos(yaw) * 1.4, yaw + k * 0.55, s.r + 1.6, { sweep: 1.5, thick: 1.2, life: 0.24 });
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.45, light: 3 });
      for (const t of [0, 0.3]) later(g, t, () => {
        g.vfx.sparks(hit.x + sin(yaw) * 1.4, y + 1.2, hit.z + cos(yaw) * 1.4, [0xffffff, 0xc8daf4, L.hue], 22, 7, 0.09, 0.42, 7, 2);
        sfx(2300, 0.1, 'square', 0.07, -1500);
        sfx(1500, 0.14, 'sawtooth', 0.05, -900);
      });
      thud(g, 70, 420, 0.16);
      shake(0.44);
    },
  },
  // Nose on the floor and the tail straight up over it, the star swelling; then it whips across, and lets three jets go.
  venomfan: {
    live(m, i) {
      if (i.hit) return;
      const p = point(m);
      gather(m, L, p, { rate: 46, r: 2.4, size: 0.12, key: 'fill' });
      drip(m, L, p, { rate: 20, r: 0.3, size: 0.12, key: 'over' });
    },
    strike(m, { g, s, x, y, z, yaw, lines, sfx, shake }) {
      // The tail comes across from its right to its left, and lets go down each lane as it passes it.
      lines.forEach((a, i) => later(g, 0.02 + i * 0.08, () => {
        const from = point(m);
        beam(g, L, from, { x: x + sin(a) * s.l, y: y + 0.4, z: z + cos(a) * s.l }, 1.1, 0.34);
        lane(g, L, x, y, z, a, 2, s.l, s.w, { secs: 0.22, k: 0.8, step: 2.6 });
        g.vfx.flash(from.x, from.y, from.z, L.hue, 4, 0.2, 12);
        sfx(520 - i * 60, 0.5, 'sawtooth', 0.08, -330);
      }));
      edge(g, L, x, y + 5, z, yaw, 4.6, { sweep: 1.5, thick: 0.8, life: 0.3 });
      // What it leaves on the floor goes on working at it.
      lines.forEach((a, i) => { for (const d of [5, 9, 13]) later(g, 0.4 + i * 0.08 + d * 0.02, () => rise(m, L, { x: x + sin(a) * d, y: y + 0.05, z: z + cos(a) * d }, { rate: 900, r: 1, up: 1.4, key: `fume${i}${d}` })); });
      thud(g, 60, 200, 0.18);
      shake(0.5);
    },
  },
  // Down through the floor, tail last, and along under it with only the star showing. Where the star stops, it comes up.
  underfloor: {
    stage(put, s, { m }) {
      // The flags it lifts as it goes by under them, and the hole it comes up out of.
      const w = m.windAt || m;
      const far = surfacing(m);
      const stays = 1 - smooth((s - 0.8) / 0.5);
      const flags = (key, d, since, size, turn) => {
        const k = min(1, since / 0.12) * stays;
        if (since > 0 && k > 0.02) put(key, heavedFloor, w.x + sin(w.yaw) * d, m.y - (1 - k) * 0.5, w.z + cos(w.yaw) * d, { ry: turn, s: size, sy: size * k });
      };
      flags('dive', 1.2, s + 0.98, 1.5, 0.4);
      const n = max(1, Math.round(far / 1.7));
      for (let k = 1; k < n; k++) {
        const d = 1.2 + ((far - 1.2) * k) / n;
        flags(`run${k}`, d, gone(s) * far - d + 0.5, 0.72 + (k % 2) * 0.12, k * 1.7);
      }
      flags('burst', far, s + 0.05, 2.5, 1.1);
    },
    live(m, i) {
      if (i.hit || i.at < -1.02) return;
      const d = max(1.2, gone(i.at) * surfacing(m));
      const p = { x: m.x + sin(m.yaw) * d, y: m.y + 0.1, z: m.z + cos(m.yaw) * d };
      rise(m, { ...L, hi: L.dust, deep: 0x222b48 }, p, { rate: 90, r: 1.1, up: 3.4, size: 0.16, life: 0.6, g: 9, key: 'grit' });
      if (i.at > THERE) gather(m, L, p, { rate: 60, r: SK.underfloor.r, key: 'under' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      const d = surfacing(m);
      const w = m.windAt || m;
      const p = { x: w.x + sin(w.yaw) * d, z: w.z + cos(w.yaw) * d };
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.1, light: 6 });
      crater(g, p.x, y, p.z, q.r * 0.9, { chips: [0x36425f, 0x515f7e, 0x1c2a5e], dust: L.dust, hot: L.hue });
      shock(g, q.x, y + 0.05, q.z, L.hi, q.r * 1.35);
      scatter(g, p.x, y + 0.6, p.z, [L.hi, L.hue, 0x74839f], 34, 7, 0.17, 1.1, 10, 7);
      later(g, 0.3, () => { thud(g, 44, 120, 0.2); g.fx.dust(p.x, y, p.z, 12, 4, L.dust); shake(0.4); });
      thud(g, 32, 190, 0.28);
      sfx(130, 0.9, 'sawtooth', 0.14, 160);
      shake(0.85);
    },
  },
  // Down low with its claws folded and the tail laid out along the floor to one side; then all the way round.
  tailsweep: {
    live(m, i) {
      const p = point(m);
      if (i.wind) drip(m, L, { ...p, y: p.y + 0.3 }, { rate: 30, r: 0.5, key: 'lash' });
      else if (i.at < 0.4) rise(m, L, { ...p, y: m.y + 0.1 }, { rate: 190, r: 0.8, up: 2.4, size: 0.12, g: 5, key: 'lash' });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      hoop(g, L, x, y, z, s.r0, s.r, { secs: 0.26, n: 12, k: 0.45 });
      edge(g, L, x, y + 1.1, z, yaw + 0.4, s.r * 0.96, { sweep: 5.6, thick: 1.8, life: 0.36 });
      edge(g, L, x, y + 0.7, z, yaw + 2.6, s.r * 0.7, { sweep: 4.4, thick: 1, life: 0.3 });
      sfx(210, 0.5, 'sawtooth', 0.14, 220);
      later(g, 0.1, () => tone(g, 900, 0.36, 'triangle', 0.07, -600));
      thud(g, 56, 150, 0.18);
      shake(0.56);
    },
  },
};

export default makeGrand('midnightsting', {
  look: L,
  height: 3.7,
  flare: [0.34, 0.16, 0.62],
  rageText: 'SKATHRIX WANTS YOU TO LOOK UP',
  head: { fwd: SKATHRIX.fang[2] * U + 0.1, up: SKATHRIX.body[1] * U },
  build: buildSkathrix,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, v]) => [k, { ...v, stage: moves[k].stage }])), goes, dies: goesDown, gone: DONE.gone }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { sting: [340, 0.7, 'triangle'], pincers: [700, 0.4, 'square'], venomfan: [230, 1, 'sawtooth'], underfloor: [58, 1.1, 'sawtooth'], tailsweep: [150, 0.8, 'triangle'] },
  live(m, i) {
    // A bead gathers at the point of the sting, and falls.
    drip(m, L, point(m), { rate: i.enraged ? 7 : 2.4, r: 0.04, size: 0.1, key: 'venom' });
    if (i.enraged) rise(m, L, i.point(-0.3, 1), { rate: 9, r: 1.3, up: 1, size: 0.08, life: 1, key: 'sky' });
    // Alone: the pen burns where it is on the floor; one shear strikes sparks off the other; and what its stars say goes up from them.
    const T = m.skathrix?.T;
    if (m.habit === 'draws' && T > INK.from && T < INK.to) drip(m, L, point(m), { rate: 26, r: 0.1, size: 0.09, key: 'ink' });
    if (m.habit === 'whets' && STROKES.some(([a, b]) => T > a && T < b)) {
      const node = m.model.parts.arms[1].blades[0];
      for (const { R } of monsterEvents(m, 'whet', 34)) {
        node.localToWorld(at.set(0, 0, (0.3 + 0.6 * R()) * SKATHRIX.blade * U));
        i.g.vfx.sparks(at.x, at.y, at.z, [0xffffff, 0xffd878], 3, 2.4, 0.06, 0.3, 7, 1);
      }
    }
    if (m.habit === 'looks up' && T > ANSWER[0] && T < ANSWER[1] + 0.6) rise(m, L, i.point(0.6 - 2.4 * ((T - ANSWER[0]) / (ANSWER[1] - ANSWER[0])), 1.1), { rate: 14, r: 0.5, up: 1.4, size: 0.08, life: 1.2, key: 'answer' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
