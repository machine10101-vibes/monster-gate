import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three';
import { GRAND_KITS } from '../../../data/grandBosses.js';
import { ramp } from '../../beastMoves.js';
import { monsterEvents } from '../../monsterDice.js';
import { makeGrand } from '../brain.js';
import { CLUB, FARROW_U as U } from '../farrowsForm.js';
import { DONE, MOVES, TOSS, buildFarrows, catches, reaches, spunAt } from '../farrows.js';
import { fighterBody } from '../fighterBody.js';
import { boom, chime, edge, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { BOARDS, BULBS, FLAMES } from '../showPaint.js';
import { lighted, stage } from '../specials/farrows.js';
import { withStage } from '../specialStage.js';

/**
 * Tick and Tumble, the Flying Farrows (src/data/midCasBosses.js). Round, with the fire let out; four clubs, and where they come down; over, both at once; a mouthful of it; and along
 * the wire.
 */
const KIT = GRAND_KITS.farrows.kit;
const { cos, max, PI, sin } = Math;
const TAU = PI * 2;
const L = FLAMES;
const SCALE = 1.6;
const from = (m) => m.windAt || { x: m.x, z: m.z, yaw: m.yaw };
const at = (o, x = 0, y = 0, z = 0) => o.localToWorld(new Vector3(x * U, y * U, z * U));
const puffs = (g, x, y, z, n, out, size = 0.6) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + x; g.vfx.puff(x + sin(a) * 0.4, y + 0.15, z + cos(a) * 0.4, sin(a) * out, 0.5, cos(a) * out, L.dust, size, 0.9, { grow: 2.2, alpha: 0.4 }); } };

/* The wire: it is there as soon as he has looked at it. */
let wireGeo = null;
const wire = () => {
  const g = new Group();
  const { thread, bulb, lit, line } = (wireGeo ||= { thread: new CylinderGeometry(0.035, 0.035, 1, 6).rotateX(PI / 2).translate(0, 0, 0.5), bulb: new BoxGeometry(0.16, 0.16, 0.16), line: new MeshLambertMaterial({ color: 0x8e8c98, emissive: 0x3a3222 }), lit: new MeshBasicMaterial({ color: 0xffd890, toneMapped: false }) });
  const w = new Mesh(thread, line);
  g.add(w);
  for (let i = 0; i <= 12; i++) { const b = new Mesh(bulb, lit); b.position.set(0, -0.06, i / 12); b.scale.set(1, 1, 1 / 17); g.add(b); }
  for (const o of g.children) { o.castShadow = false; o.userData.sharedGeo = true; }
  return g;
};
/** What a club leaves on the air behind it. */
const trails = (m, key, rate, size = 0.12) => m.model.parts.clubs.forEach((o, i) => {
  if (!o.visible) return;
  for (const { R } of monsterEvents(m, `${key}${i}`, rate)) { const q = at(o, 0, CLUB.wick + 3); m.game.fx.emit(q.x, q.y, q.z, (R() - 0.5) * 0.8, 0.6 + R(), (R() - 0.5) * 0.8, [L.hi, L.hue, L.deep][(R() * 3) | 0], size * (0.6 + R()), 0.45, -1); }
});

const moves = {
  pinwheel: {
    live(m, i) { if (i.at > -0.3 && i.at < 0.8) trails(m, 'wheels', 40, 0.16); },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      for (let k = 0; k < 9; k++) later(g, k * 0.065, () => {
        const a = yaw + spunAt(k * 0.065);
        for (const e of [0, TAU / 3, (2 * TAU) / 3]) edge(g, k % 2 ? L : BULBS, x, y + 1.4, z, a + e, s.r, { sweep: 1, thick: 1, life: 0.2 });
        for (const e of [0, PI]) g.vfx.sparks(x + sin(a + e) * s.r * 0.8, y + 0.7, z + cos(a + e) * s.r * 0.8, [L.hi, L.hue], 8, 4, 0.12, 0.6, 5, 3, 0.4);
        sfx(300 + 60 * (k % 3), 0.14, 'sawtooth', 0.07, 140);
      });
      g.vfx.ring(x, y + 0.12, z, { color: L.hue, r0: 1, r1: s.r, life: 0.5, thick: 0.26 });
      g.vfx.scorch(x, z, s.r * 0.9, L.mark, 0.4, 4);
      thud(g, 70, 220, 0.14);
      shake(0.35);
    },
  },
  clubtoss: {
    stage(put, s, { m }) {
      if (s < TOSS.leaves || s > TOSS.back) return;
      const w = from(m);
      const { parts: p } = m.model;
      KIT.spots('clubtoss', w.x, w.z, w.yaw).forEach((q, i) => {
        const hand = at(p[i < 2 ? 'tHandR' : 'tHandL']);
        const y = m.game.world.heightAt(q.x, q.z) + 0.9;
        const u = s < 0 ? (s - TOSS.leaves) / -TOSS.leaves : 1 - ramp(TOSS.turns, TOSS.back, s);
        const up = s < 0 ? 3.4 : 4.6;
        put(`club${i}`, lighted, hand.x + (q.x - hand.x) * u, hand.y + (y - hand.y) * u + up * 4 * u * (1 - u), hand.z + (q.z - hand.z) * u, { ry: w.yaw, rx: s < 0 ? PI * (1 + 2 * u) - TAU : PI + (1 - u) * TAU * 1.5, s: SCALE });
      });
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      KIT.spots('clubtoss', x, z, yaw).forEach((q, i) => later(g, 0.02 * i, () => { boom(g, L, q.x, y, q.z, q.r || s.r || 2.3, { k: 0.8, crack: false, light: i < 2 ? 4 : 0 }); sfx(110 + 24 * i, 0.3, 'square', 0.13, -50); }));
      thud(g, 64, 200, 0.18);
      shake(0.45);
    },
    live(m, i) { if (i.at > -1 && i.at < -0.44) trails(m, 'toss', 16); },
  },
  somersault: {
    live(m, i) {
      if (i.at > -0.4 && i.at < 0.05) trails(m, 'over', 70, 0.16);
      const S = (m.sprung ||= {});
      if (i.at < -0.36) S.up = false; else if (!S.up) { S.up = true; if (i.at < -0.1) { puffs(m.game, m.x, m.y, m.z, 8, 2, 0.7); tone(m.game, 240, 0.34, 'triangle', 0.16, 700); } }
    },
    strike(m, { g, s, y, yaw, marks, sfx, shake }) {
      const q = marks[0];
      const w = from(m);
      const d = reaches(m);
      boom(g, BOARDS, q.x, y, q.z, s.r, { k: 0.9 });
      for (let n = 0; n < 6; n++) { const a = (n / 6) * TAU + yaw; g.vfx.sparks(q.x + sin(a) * s.r * 0.5, y + 0.5, q.z + cos(a) * s.r * 0.5, [L.hi, L.hue], 10, 5, 0.12, 0.8, 6, 4, 0.5); }
      puffs(g, w.x + sin(w.yaw) * d, y, w.z + cos(w.yaw) * d, 8, 2.6, 0.8);
      thud(g, 46, 160, 0.24);
      sfx(520, 0.3, 'triangle', 0.1, 220);
      shake(0.65);
    },
  },
  firebreath: {
    live(m, i) {
      const h = m.model.parts.tHead;
      const q = at(h, 0, 1.8, 7);
      if (i.at > -0.9 && i.at < -0.05) gather(m, L, q, { rate: 60, r: 2.2, size: 0.14, key: 'draws' });
      if (i.at < -0.02 || i.at > 0.58) return;
      // Out of her mouth, down and along the boards, in each of the lanes.
      const yaws = KIT.lines('firebreath', from(m).yaw);
      const l = KIT.skills.firebreath.r || KIT.skills.firebreath.l || 11;
      for (const { R } of monsterEvents(m, 'breath', 170)) {
        const a = yaws[(R() * yaws.length) | 0] + (R() - 0.5) * 0.36;
        const v = (l - 1) / 0.5;
        m.game.fx.emit(q.x, q.y, q.z, sin(a) * v, -(q.y - m.y - 0.5) / 0.46 + (R() - 0.5) * 2, cos(a) * v, [L.hi, L.hue, L.hue, L.deep][(R() * 4) | 0], 0.24 + 0.24 * R(), 0.5, 0);
      }
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      const yaws = KIT.lines('firebreath', yaw);
      const l = s.r || s.l || 11;
      for (let k = 0; k < 4; k++) later(g, k * 0.12, () => {
        const q = at(m.model.parts.tHead, 0, 1.8, 6);
        for (const a of yaws) for (const d of [l * 0.45, l * 0.86]) g.vfx.streak(q, { x: x + sin(a) * d, y: y + 0.4, z: z + cos(a) * d }, { color: d > l * 0.6 ? L.hue : L.hi, width: d > l * 0.6 ? 1.5 : 0.7, life: 0.24 });
      });
      for (const a of yaws) lane(g, L, x, y, z, a, 1.6, l, 2.6, { secs: 0.26, k: 0.5, tear: false });
      tone(g, 130, 0.7, 'sawtooth', 0.18, 120);
      sfx(900, 0.6, 'sawtooth', 0.05, -500);
      shake(0.4);
    },
  },
  tightrope: {
    stage(put, s, { m }) {
      const k = ramp(-1.1, -0.7, s) * (1 - ramp(0.66, 0.9, s));
      if (k <= 0) return;
      const w = from(m);
      put('wire', wire, w.x, m.y + 0.16 + (s > 0 && s < 0.7 ? 0.03 * sin(s * 60) : 0), w.z, { ry: w.yaw, sx: 1, sy: 1, sz: max(0.01, k * KIT.skills.tightrope.l) });
    },
    live(m, i) {
      if (i.at > 0 && i.at < 0.66) { trails(m, 'along', 60, 0.16); for (const _ of monsterEvents(m, 'steps', 11)) tone(m.game, 700 + 90 * ((m.stepped = ((m.stepped || 0) + 1) % 5)), 0.07, 'triangle', 0.08, 30); }
      if (i.at > -1.1 && i.at < -0.7 && !m.strung) { m.strung = true; tone(m.game, 1180, 0.4, 'triangle', 0.1, 500); }
      if (i.at > 0) m.strung = false;
    },
    strike(m, { g, s, x, y, z, yaw, sfx, shake }) {
      lane(g, BULBS, x, y, z, yaw, 1, s.l, s.w, { secs: 0.42, k: 0.45, tear: false });
      for (const e of [-1, 1]) for (let k = 0; k < 8; k++) later(g, k * 0.055, () => { const d = 1 + k * (s.l / 8); g.vfx.sparks(x + sin(yaw) * d + cos(yaw) * e * 1.2, y + 1.6, z + cos(yaw) * d - sin(yaw) * e * 1.2, [L.hi, L.hue], 7, 3, 0.12, 0.7, 6, 3, 0.4); });
      sfx(1400, 0.4, 'triangle', 0.1, -500);
      thud(g, 90, 260, 0.1);
      shake(0.3);
    },
  },
};

/** One after the other they go out; and somebody, up in the dark, claps. */
function ends(m, u) {
  const S = (m.ended ||= { n: 0 });
  const g = m.game;
  if (!S.caught && u >= DONE.caught) { S.caught = true; puffs(g, m.x, m.y, m.z, 7, 1.6, 0.6); thud(g, 60, 170, 0.14); scatter(g, m.x, m.y + 2, m.z, [BULBS.hi, BULBS.hue, 0xd8585a], 26, 3, 0.1, 1.4, 3, 2); }
  while (S.n < 6 && u > DONE.out[0] + ((DONE.out[1] - DONE.out[0]) * S.n) / 5) {
    const q = at(m.model.parts.clubs[S.n++], 0, CLUB.wick, 0);
    for (let k = 0; k < 2; k++) g.vfx.puff(q.x, q.y + 0.1, q.z, 0.1 * sin(k * 3), 0.9, 0, 0x9a948c, 0.3, 1.2, { grow: 2.2, alpha: 0.4 });
    tone(g, 420 - 40 * S.n, 0.2, 'triangle', 0.06, -120);
  }
  if (!S.sung && u > 2.3) { S.sung = true; chime(g, 520, 0.1, 4); }
}

export default makeGrand('farrows', {
  look: FLAMES,
  height: 4.4,
  rageText: 'THE FARROWS ARE OFF THE WIRE',
  build: buildFarrows,
  body: withStage(fighterBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, O]) => [k, { ...moves[k], ...O }])), dies: (m, dt, u) => { catches(m, dt, u); ends(m, u); }, gone: DONE.gone }), stage),
  tones: { pinwheel: [360, 0.9, 'triangle'], clubtoss: [520, 0.5, 'triangle'], somersault: [420, 0.5, 'triangle'], firebreath: [160, 1, 'sawtooth'], tightrope: [880, 0.5, 'triangle'] },
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  live(m, i) {
    trails(m, 'burns', i.enraged ? 11 : 5, 0.09);
    if (i.enraged) rise(m, L, i.point(0, 0.3), { rate: 12, r: 1, up: 2.2 });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
