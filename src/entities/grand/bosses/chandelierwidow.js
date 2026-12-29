import * as THREE from 'three';
import { GRAND_BOSSES, GRAND_KITS } from '../../../data/grandBosses.js';
import { hangForm } from '../../formRig.js';
import { crater, shock } from '../../impactFx.js';
import { makeGrand } from '../brain.js';
import { carvedBody } from '../fighterBody.js';
import { LOOKS, beam, boom, chime, drip, gather, lane, later, rise, scatter, thud, tone } from '../looks.js';
import { DONE, HELD, MOVES, PULLED, TRIM, WOOL, buildVeshkara, flameIn, goes, goesDown, handIn, needleIn, spinnerIn, topIn } from '../veshkara.js';
import { CHILD_HIGH, WIDOW, WIDOW_U as U, armAt, veshkaraForm } from '../veshkaraForm.js';

/**
 * Veshkara, the Chandelier Widow (src/data/grandBosses.js). She rears and comes down on you to kiss; stands up on her points, brings her back round
 * under her until the hourglass looks at you, and throws three lines of burning web; goes up on a thread and comes down on all eight needles at once; and
 * puts her nose to the floor and her back to the ceiling and lets her brood down with their candles lit. When she draws her legs in and looks up, look up.
 * Her body is in src/entities/grand/veshkaraForm.js, and how she goes in src/entities/grand/veshkara.js.
 */
const L = LOOKS.candle;
const B = GRAND_BOSSES.chandelierwidow;
const { kit } = GRAND_KITS.chandelierwidow;
const { sin, cos, max, PI } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };
const BIG = B.scale;

/** Things of the hall's, of the same make as what she has on her. */
const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const piece = (...ids) => () => {
  const { joint } = hangForm(veshkaraForm(), U, undefined, lit());
  const root = new THREE.Group();
  for (const id of ids) joint(root, [0, 0, 0], id);
  return root;
};
/** The chandelier of the Library: hers is the fellow of it. */
const hallLight = () => {
  const { joint } = hangForm(veshkaraForm(), U, undefined, lit());
  const root = new THREE.Group();
  joint(root, [0, 0, 0], 'crown');
  for (let i = 0; i < 8; i++) joint(root, [sin(armAt(i)) * WIDOW.flame.r, WIDOW.flame.y - 0.6, cos(armAt(i)) * WIDOW.flame.r], 'flame').name = 'flames';
  return root;
};
const broodling = piece('child', 'stepsA');
const thread = piece('strand');
const _a = new THREE.Vector3();
/** A length of thread between two places in the hall. */
function strung(put, key, a, b, thick = 1.4) {
  _a.copy(b).sub(a);
  const long = _a.length();
  if (long < 0.05) return;
  // It hangs down as it is made: laid over by the angle from there, and turned to where it goes.
  put(key, thread, a.x, a.y, a.z, { ry: Math.atan2(_a.x, _a.z), rx: -Math.acos(clamp(-_a.y / long, -1, 1)), s: thick, sy: long / U });
}

const FALL = 0.36;
const CEILING = 9.5;
const plain = ({ x, y, z }) => ({ x, y, z });
/** What each of her attacks does to the hall. */
const moves = {
  // Up on her back four with the front four spread and her fangs out; and down on top of whoever it is.
  kiss: {
    live(m, i) {
      if (i.wind) drip(m, LOOKS.blood, i.point(0.7, 1.2), { rate: 24, r: 0.3, size: 0.1, key: 'lips' });
    },
    strike(m, { g, y, yaw, marks: [q], point, sfx, shake }) {
      const lips = point(1.85, 0.3);
      boom(g, L, q.x, q.y, q.z, q.r, { k: 0.55, light: 4 });
      // Two red marks, side by side.
      for (const k of [-1, 1]) {
        const [x, z] = [lips.x + cos(yaw) * k * 0.42, lips.z - sin(yaw) * k * 0.42];
        g.vfx.ring(x, y + 0.14, z, { color: 0xff4a58, r0: 0.1, r1: 1.1, life: 0.55, thick: 0.4 });
        scatter(g, x, y + 0.4, z, [LOOKS.blood.hi, LOOKS.blood.hue], 12, 3.6, 0.11, 0.8, 9, 3.4);
      }
      for (const k of [-1, 1]) for (const d of [1.5, 0.7]) {
        const p = point(d + 0.9, 0, k * (2 - d * 0.6));
        g.vfx.crack(p.x, p.z, 0.9, { life: 3 });
        g.vfx.debris(p.x, y + 0.1, p.z, { color: LOOKS.stone.chips, count: 5, speed: 3, up: 3.6, size: [0.06, 0.16], life: 1.6 });
      }
      thud(g, 62, 380, 0.2);
      sfx(1250, 0.18, 'triangle', 0.1, -700);
      shake(0.5);
    },
  },
  // Up on her points, her back brought round between her legs until the hourglass looks ahead; three threads, alight.
  castweb: {
    stage(put, s, { m }) {
      // The thread between her two front needles, over and under, until she lets it go.
      if (s < -0.7 || s > 0.02) return;
      const [l, r] = [needleIn(m, 0), needleIn(m, 1)];
      const mid = l.clone().add(r).multiplyScalar(0.5);
      const sag = 0.24 + 0.1 * sin(s * 40);
      const low = mid.clone().setY(max(m.y + 0.4, mid.y - 1.5 - sag));
      strung(put, 'over', l, r);
      strung(put, 'downL', l, low);
      strung(put, 'downR', r, low);
      strung(put, 'tied', low, spinnerIn(m), 1.1);
    },
    live(m, i) {
      if (i.wind) gather(m, L, plain(spinnerIn(m)), { rate: 34, r: 1.8, size: 0.1, key: 'spin' });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      const from = plain(spinnerIn(m));
      lines.forEach((a, i) => later(g, i * 0.035, () => {
        const far = { x: x + sin(a) * s.l, y: y + 0.14, z: z + cos(a) * s.l };
        // The thread first, and then the fire along it.
        beam(g, LOOKS.silk, from, far, 0.34, 0.5);
        for (const k of [-1, 1]) g.vfx.streak(from, { x: far.x + cos(a) * k * s.w * 0.42, y: far.y, z: far.z - sin(a) * k * s.w * 0.42 }, { color: LOOKS.silk.hue, width: 0.12, life: 0.6 });
        for (let d = 3; d < s.l; d += 2.5) {
          const [px, pz] = [x + sin(a) * d, z + cos(a) * d];
          g.vfx.streak({ x: px + cos(a) * s.w * 0.45, y: y + 0.12, z: pz - sin(a) * s.w * 0.45 }, { x: px - cos(a) * s.w * 0.45, y: y + 0.12, z: pz + sin(a) * s.w * 0.45 }, { color: LOOKS.silk.hue, width: 0.1, life: 0.6 });
        }
        lane(g, L, x, y, z, a, 1.8, s.l, s.w, { secs: 0.3, k: 0.6, step: 2.5, tear: false });
        sfx(1500 - i * 180, 0.3, 'triangle', 0.07, -900);
      }));
      thud(g, 90, 300, 0.12);
      later(g, 0.12, () => tone(g, 160, 0.8, 'sawtooth', 0.08, 90));
      shake(0.42);
    },
  },
  // Low, with her legs drawn in and her face turned up, and her own candles down to a blue bead. It lands.
  chandelier: {
    stage(put, s, { m }) {
      const w = s < 0 ? m : m.windAt || m;
      const q = kit.blastAt('chandelier', w.x, w.z, w.yaw);
      // Let down a little way from the ceiling, swinging; then nobody is holding it.
      const down = smooth((s + 1.15) / 0.5);
      const drop = clamp((s + FALL) / FALL, 0, 1) ** 2;
      const gone = smooth((s - 0.75) / 0.4);
      const held = 1 - drop;
      // She has the end of what it hangs by; and lets that go when she has pulled it.
      if (s > HELD && s < PULLED + 0.14) {
        const [l, r] = [handIn(m, 0), handIn(m, 1)];
        const slack = smooth((s - PULLED - 0.02) / 0.12);
        strung(put, 'pull', new THREE.Vector3(l.x, m.y + CEILING + 3 - slack * 5, l.z), l);
        strung(put, 'end', l, r.setY(r.y - 0.5 - 0.7 * slack));
      }
      if (down < 0.02 || gone > 0.98) return;
      const y = m.y + (CEILING - down * 2.6) * held;
      const tilt = s > 0 ? 0.16 * smooth(s / 0.1) : 0;
      const size = 4.6;
      const o = put('light', hallLight, q.x, y + tilt * 1.6 - gone * 3, q.z, { s: size, ry: 0.6 + s * 0.2 * held, rx: sin(s * 3.2) * 0.07 * held + tilt, rz: cos(s * 2.6) * 0.07 * held - tilt * 0.7 });
      // Its candles stream as it falls; and are out.
      const out = max(0.001, s > 0 ? 1 - smooth(s / 0.16) : 1);
      for (const f of o.children) if (f.name === 'flames') f.scale.set(out, out * (1 + 0.9 * drop * held + 0.12 * sin(s * 31 + f.position.x * 40)), out);
      if (held > 0.99) put('chain', thread, q.x, m.y + CEILING + 4, q.z, { s: 5, sy: (CEILING + 4 - (y - m.y) - 26 * U * size) / U });
    },
    live(m, i) {
      if (!i.wind) return;
      const q = kit.blastAt('chandelier', m.x, m.z, m.yaw);
      drip(m, { hue: 0xf2e6cc, deep: 0xffc85a }, { x: q.x, y: m.y + 7.4, z: q.z }, { rate: 40, r: 2.8, size: 0.13, key: 'wax' });
    },
    strike(m, { g, y, marks: [q], sfx, shake }) {
      boom(g, L, q.x, q.y, q.z, q.r, { k: 1.3, light: 8 });
      crater(g, q.x, y, q.z, q.r * 0.8, { chips: [0x383440, 0x6e748a, 0xf2e6cc], dust: LOOKS.stone.dust, hot: L.hue });
      shock(g, q.x, y + 0.06, q.z, L.hi, q.r * 1.25);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + 0.3;
        later(g, 0.03 + (k % 3) * 0.04, () => g.vfx.sparks(q.x + sin(a) * 3, y + 0.5, q.z + cos(a) * 3, [0xffffff, 0xd4e2fa, L.hi], 9, 6, 0.1, 0.7, 9, 3));
      }
      thud(g, 34, 520, 0.28);
      chime(g, 1300, 0.1, 5);
      sfx(2400, 0.7, 'triangle', 0.06, -1700);
      shake(0.9);
    },
  },
  // Up off the floor on a thread with her legs folded together over her; and down on the points of all eight.
  eightneedles: {
    stage(put, s, { m }) {
      // What she hangs by.
      if (s < -0.86 || s > -0.06) return;
      const top = topIn(m);
      strung(put, 'hung', new THREE.Vector3(top.x, m.y + CEILING + 5, top.z), top, 1.8);
    },
    live(m, i) {
      if (i.wind && i.at > -0.5) for (const a of kit.lines('eightneedles', m.yaw)) drip(m, LOOKS.silver, { x: m.x + sin(a) * 2.8, y: m.y + 3.4, z: m.z + cos(a) * 2.8 }, { rate: 7, r: 0.1, key: `point${Math.round(a * 10)}` });
    },
    strike(m, { g, s, x, y, z, lines, sfx, shake }) {
      lines.forEach((a, i) => {
        const d = 47 * U * BIG;
        const p = { x: x + sin(a) * d, z: z + cos(a) * d };
        lane(g, LOOKS.silver, x, y, z, a, 2.4, s.l, s.w, { secs: 0.16, k: 0.4, step: 3 });
        shock(g, p.x, y + 0.05, p.z, i % 2 ? LOOKS.silver.hue : L.hue, 1.5);
        later(g, 0.02 + (i % 4) * 0.02, () => sfx(1900 + i * 90, 0.1, 'square', 0.035, -1200));
      });
      g.vfx.ring(x, y + 0.12, z, { color: L.hue, r0: 0.6, r1: s.l, life: 0.4, thick: 0.2 });
      g.fx.dust(x, y, z, 14, 5, LOOKS.stone.dust);
      thud(g, 46, 240, 0.24);
      shake(0.7);
    },
  },
  // Nose to the floor and her back straight up; seven threads come down from the ceiling, with a light on each.
  candlebrood: {
    stage(put, s, { m }) {
      const w = s < 0 ? m : m.windAt || m;
      kit.spots('candlebrood', w.x, w.z, w.yaw).forEach((q, k) => {
        const late = (k % 3) * 0.05;
        const down = smooth((s + 1.02 - late) / 0.62);
        const drop = clamp((s + 0.14) / 0.14, 0, 1) ** 2;
        const y = m.y + (CEILING - down * (CEILING - 2.3 - (k % 2) * 0.5)) * (1 - drop);
        const gone = 1 - smooth((s - 0.12) / 0.14);
        if (s < -1.02 + late || gone < 0.02) return;
        const sway = sin(s * 3 + k * 1.9) * 0.3 * (1 - drop);
        put(`one${k}`, broodling, q.x + sway, y + CHILD_HIGH * U * 2.6, q.z + sway * 0.6, { ry: k * 1.3 + s * 1.4 * (1 - drop), rz: sway * 0.4, s: 2.6 * gone });
        if (drop < 1) put(`line${k}`, thread, q.x + sway, m.y + CEILING + 4, q.z + sway * 0.6, { s: 1.6, sy: (m.y + CEILING + 4 - y - 1) / U });
      });
    },
    strike(m, { g, y, marks, sfx, shake }) {
      marks.forEach((q, i) => later(g, 0.01 + (i % 3) * 0.05, () => {
        boom(g, L, q.x, q.y, q.z, q.r, { k: 0.7, light: i % 3 ? 0 : 5 });
        g.vfx.prism(q.x, y, q.z, { w: 0.9, h: 3.4, color: L.hue, core: L.hi, rise: 0.05, hold: 0.12, fall: 0.3, taper: 0.2, alpha: 0.85 });
        tone(g, 300 + i * 40, 0.4, 'sawtooth', 0.06, -180);
      }));
      thud(g, 58, 200, 0.2);
      sfx(880, 0.6, 'triangle', 0.06, -520);
      shake(0.56);
    },
  },
};

export default makeGrand('chandelierwidow', {
  look: L,
  height: 3.1,
  flare: [0.4, 0.08, 0.1],
  rageText: 'VESHKARA LIGHTS THEM ALL',
  head: { fwd: WIDOW.eye[2] * U + 0.2, up: WIDOW.eye[1] * U },
  build: buildVeshkara,
  body: carvedBody({ moves: Object.fromEntries(Object.entries(MOVES).map(([k, v]) => [k, { ...v, stage: moves[k].stage }])), goes, dies: goesDown, gone: DONE.gone }),
  strikes: Object.fromEntries(Object.entries(moves).map(([k, v]) => [k, v.strike])),
  tones: { kiss: [620, 0.6, 'triangle'], castweb: [900, 0.8, 'sawtooth'], chandelier: [110, 1.2, 'triangle'], eightneedles: [1200, 0.6, 'square'], candlebrood: [420, 1, 'triangle'] },
  live(m, i) {
    // Wax off her crown, smoke off her candles.
    drip(m, { hue: 0xf2e6cc, deep: 0xffc85a }, i.point(0.03, 1.95), { rate: i.enraged ? 12 : 5, r: 1.6, size: 0.09, key: 'tallow' });
    if (i.enraged) rise(m, L, i.point(0.03, 2.4), { rate: 16, r: 1.8, up: 1.5, size: 0.09, life: 0.9, key: 'lit' });
    // Alone: a wisp off the candle she has put out; and the ends of the wool as she eats it.
    const T = m.veshkara?.T;
    if (m.habit === 'trims' && T > TRIM.out && T < TRIM.lit) rise(m, { ...L, hi: 0xd8d2dc, hue: 0xb0a8b4, deep: 0x8a8490 }, plain(flameIn(m, 0)), { rate: 16, r: 0.06, up: 1.5, size: 0.1, life: 1.1, key: 'wisp' });
    if (m.habit === 'knits' && T > WOOL.eats[0] + 0.3 && T < WOOL.eats[1]) drip(m, { hue: 0xd42c3c, deep: 0xdcd6da }, i.point(1, 0.4), { rate: 14, r: 0.25, size: 0.08, key: 'wool' });
    moves[i.wind || i.hit]?.live?.(m, i);
  },
});
