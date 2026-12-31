import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from '../../beastMoves.js';
import { clock, leap } from '../../elfRig.js';
import { buildMan, drift, stance, swing } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { JAW, SWORD, TAIL, VIPER_BONES, VIPER_U, dustviperForm } from '../dustviperForm.js';

/**
 * How a Dustviper Cutthroat goes about it (his body is src/entities/grand/dustviperForm.js). He stands low and is never quite still: he sways from side
 * to side as a cobra does, and his head stays where it is while the rest of him goes. The hood is half shut while there is nobody to see it.
 *
 * He cuts across behind his buckler; he goes up off the floor and comes down with the sword; he is drawn back along his own tail, and is let go. Left
 * alone he tries the air with his tongue, knocks on his buckler to hear who else is awake, and looks along the edge of his sword.
 */
const { max, min, PI, sin } = Math;
const U = VIPER_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = lerp(a[q] ?? 0, b[q], k); return o; };

const CALM = stance({ lean: 0.2, twist: 0.1, turn: 0.06, crouch: 0.075, rx: -0.12, ry: 0, rz: 0.42, re: -1.1, rb: -0.75, ra: 0.34, rr: 0, lx: -0.5, ly: 0, lz: 0.3, le: -1.25, sy: -0.35, sp: -0.1, x0: -0.04, z0: 0.12, x1: 0.04, z1: -0.1, hx: 0.04 });
const UP = stance({ lean: 0.34, twist: 0.34, turn: 0.24, crouch: 0.17, rx: -0.2, ry: 0, rz: 0.72, re: -1.5, rb: -0.95, ra: 0.5, lx: -0.95, ly: 0, lz: 0.16, le: -1.05, sy: -0.06, sp: -0.06, x0: -0.05, z0: 0.2, x1: 0.06, z1: -0.15, hx: -0.02 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** Up as tall as he goes, with the hood out, and from side to side. */
const rises = within(0.08, 0.24, 0.72, 0.9);
/** The flat of the sword on the rim of the buckler, twice, and once more; and he listens. */
const knocks = within(0.08, 0.2, 0.56, 0.68);
const KNOCKS = [0.28, 0.36, 0.48];
const taps = (u) => KNOCKS.reduce((k, a) => max(k, ramp(a - 0.05, a, u) * (1 - ramp(a, a + 0.03, u))), 0);
const hears = within(0.6, 0.68, 0.84, 0.94);
const sights = within(0.1, 0.24, 0.74, 0.88);

export const DUSTVIPER_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.5, twist: 0.1, turn: 0.05, crouch: 0.12, rx: 0.5, rz: 0.5, re: -0.7, rb: -0.2, ra: 0.5, lx: -0.6, le: -1.4, hx: -0.06 },
  habits: [
    ({ into: u }) => { const k = rises(u); return { ...blend(k, CALM, { lean: 0.02, crouch: 0.01, lx: -0.2, le: -0.8, rb: -0.5, hx: 0.1 }), side: 0.05 * k * sin(u * 34), roll: 0.12 * k * sin(u * 34 - 0.6), hz: -0.1 * k * sin(u * 34 - 0.6) }; },
    ({ into: u }) => { const [k, t, h] = [knocks(u), taps(u), hears(u)]; return { ...blend(k, CALM, { lx: -1.1, lz: 0.05, le: -1.1, sy: 0.7, twist: 0.12, rx: -0.6, rz: 0.1, re: -1.35, rb: -0.9, ra: -0.2, lean: 0.12 }), ra: lerp(CALM.ra, -0.1 - 0.42 * t, k), hy: 0.8 * h, hz: 0.3 * h, hx: 0.04 - 0.1 * h }; },
    ({ into: u }) => { const k = sights(u); return { ...blend(k, CALM, { rx: -0.9, rz: 0.3, re: -1.2, rb: -0.52, ra: -0.5, rr: 0.7, lean: 0.1, twist: -0.1, hx: 0.06, hy: 0.12, crouch: 0.05 }), hz: 0.26 * k + 0.08 * k * sin(u * 26) }; },
  ],
  blows: {
    // From out behind his right shoulder, across, to his left hip: the buckler goes the other way.
    side: [
      stance({ lean: 0.3, twist: 0.86, turn: 0.4, crouch: 0.2, fwd: -0.06, rx: -0.5, rz: 1.35, re: -1.3, rb: -0.7, ra: 1.5, rr: 0.9, lx: -1.25, lz: 0, le: -0.7, sy: 0.1, z0: 0.34, z1: -0.26, hx: 0 }, UP),
      stance({ lean: 0.4, twist: -0.62, turn: -0.34, crouch: 0.22, fwd: 0.08, rx: -1.25, rz: 0.1, re: -0.42, rb: 0.02, ra: -0.85, rr: 1.45, lx: 0.3, lz: 0.6, le: -1, sy: -0.8, z0: 0.12, z1: 0.24, hx: -0.02 }, UP), { swing: 0.17, late: 0.05, past: 0.12, hold: 0.24, back: 0.46 },
    ],
    // Up off the floor with his feet under him, and down with all of it.
    overhead: [
      stance({ lean: -0.16, twist: 0.4, turn: 0.2, crouch: 0.08, rx: -2.5, rz: 0.3, re: -1.1, rb: -2.3, ra: 0.1, lx: -1.5, lz: 0.4, le: -0.4, sp: -0.5, z0: 0.2, z1: -0.24, hx: 0.1 }, UP),
      stance({ lean: 0.72, tip: 0.2, twist: -0.4, turn: -0.2, crouch: 0.34, fwd: 0.06, rx: -0.95, rz: 0, re: -0.3, rb: 0.42, ra: 0, lx: 0.4, lz: 0.7, le: -0.7, sy: -0.6, z0: 0.36, z1: -0.36, hx: 0.04 }, UP), { swing: 0.16, late: 0.02, past: 0.05, hold: 0.3, back: 0.5 },
    ],
    // Drawn back, and let go.
    lunge: [
      stance({ lean: 0.2, twist: 0.8, turn: 0.4, crouch: 0.28, fwd: -0.22, rx: 0.7, rz: 0.4, re: -1.75, rb: 0, ra: 0.1, rr: 0, lx: -1.4, lz: 0.05, le: -0.3, sy: 0, z0: 0.32, z1: -0.34, hx: -0.04 }, UP),
      stance({ lean: 0.62, tip: 0.22, twist: -0.75, turn: -0.4, crouch: 0.36, fwd: 0.24, rx: -1.52, rz: 0.06, re: -0.12, rb: 0, ra: 0.02, rr: 0, lx: 0.7, lz: 0.5, le: -0.3, sy: -1, z0: -0.5, z1: 0.62, hx: -0.06 }, UP), { swing: 0.12, late: 0.01, past: 0.05, hold: 0.28, back: 0.48 },
    ],
  },
  stagger: stance({ lean: -0.16, twist: 0.4, turn: 0.16, crouch: 0.14, rx: 0.1, rz: 0.9, re: -0.9, rb: -0.7, ra: 0.6, lx: -0.7, lz: 0.8, le: -0.9, z0: 0.16, z1: -0.34, hx: 0.24, hy: 0.4, jaw: 0.5 }, CALM),
  beat: { breaths: 1.5, every: 5.6, slouch: 0.04 },
  each(m, dt, C, s, wind, blow) {
    const B = snakeOf(m);
    const p = m.model.parts;
    const t = clock(m);
    const coil = s == null ? 0 : s < 0 ? ramp(-wind, -0.1, s) : 1 - ramp(0.05, 0.4, s);
    if (blow === 'overhead' && s != null) leap(m, 0.42 * ramp(-0.34, -0.17, s) * (1 - ramp(-0.13, 0.01, s) ** 2), { tuck: 0.22 });
    const own = DUSTVIPER_KIND.habits.map((h) => (m.fighting?.one === h ? m.fighting.habit || 0 : 0));
    // The hood goes out for you, and further before he strikes; struck, it claps to.
    const wide = 0.72 + 0.2 * (m.man?.up || 0) + 0.16 * coil + 0.4 * own[0] * rises(C.into) - 0.4 * clamp(C.hk || 0, 0, 1);
    B.hood = lerp(B.hood, clamp(wide, 0.5, 1.08), soon(dt, 12));
    p.hood.scale.set(B.hood * (1 + 0.012 * C.breath), 1, 1 + 0.5 * (1 - B.hood));
    p.jaw.rotation.x = max(p.jaw.rotation.x, 0.62 * coil);
    licks(m, t, coil);
    // The tail goes the other way from the shoulders, and the end of it last.
    const [fb, lr] = drift(m, C, t);
    const turn = p.hip.rotation.y + p.body.rotation.y;
    tailOf(m, dt, (i) => [REST[i] + 0.1 * fb * (i ? 1 : -0.6) + 0.05 * sin(t * 1.5 - i * 0.8) - p.hip.rotation.x * (i ? 0 : 1), (i ? 0.34 : 0.2) * sin(t * 1.25 - i * 0.9) * (1 - 0.5 * C.pace) + (0.35 * turn + 1.3 * lr) * (i + 1) * 0.4]);
    if (s != null && s > 0.01 && m.struckAt !== m.stateN) {
      m.struckAt = m.stateN;
      const g = m.game;
      p.hand.localToWorld(_v.set(0, (SWORD.point - 2) * U, -SWORD.back * U));
      g?.fx?.burst?.(_v.x, max(_v.y, m.y + 0.1), _v.z, [0xf4fcf4, 0x9ae03a, 0xe8a464], 10, 2.6, 0.06, 0.35);
      if (blow === 'overhead') g?.fx?.dust?.(_v.x, m.y, _v.z, 5, 1.4, 0xc8a878);
    }
  },
  fall: { way: 1, flat: 0.27, knees: 0.4, down: 0.92, gone: 1.7, drop: { from: 0.18, to: [1.1, 0.7], turn: 0.9, over: PI / 2 } },
  fallen: (m, dt, u, D) => ends(m, dt, u, D),
};
const snakeOf = (m) => (m.snake ||= { hood: 0.7 });

/** How his tail lies when nothing pulls at it: down from him, and up again at the end. */
const REST = [-0.86, 0.12, 0.46, 0.5];
const _v = new Vector3();
function tailOf(m, dt, at) {
  const { tail } = m.model.parts;
  tail.forEach((o, i) => { const [x, y] = at(i); swing(m, `tail${i}`, o, dt, { x, z: 0, stiff: 90 - i * 14, damp: 9 - i }); const S = (m.sways ||= [])[i] ??= { y: 0 }; S.y += (clamp(y, -0.7, 0.7) - S.y) * soon(dt, 9 - i * 1.6); o.rotation.y = S.y; });
}
/** His tongue is out for as long as it takes to say so: a flick or two every few seconds, and none while his mouth is at something else. */
function licks(m, t, busy) {
  const { tongue } = m.model.parts;
  const u = (t * 0.31) % 1;
  const out = busy > 0.1 ? 0 : within(0.02, 0.06, 0.2, 0.25)(u);
  tongue.visible = out > 0.02;
  tongue.scale.z = max(0.02, out);
  tongue.rotation.x = 0.36 * sin(t * 34) * out;
}
/** Down on his face; the hood shuts, and the end of his tail does not know yet. */
function ends(m, dt, u, { over = 0 }) {
  const p = m.model.parts;
  const B = snakeOf(m);
  B.hood = lerp(B.hood, 0.5, soon(dt, 3));
  p.hood.scale.set(B.hood, 1, 1.2);
  p.tongue.visible = u > 1;
  p.tongue.scale.z = min(1, max(0.02, (u - 1) * 4));
  p.tongue.rotation.x = 0.5;
  const twitch = sin(u * 17) * 0.35 * (1 - ramp(1.1, 1.65, u)) * smooth(over);
  tailOf(m, dt, (i) => [lerp(REST[i], [-1.5, -0.08, 0.04, 0.02][i], over) + (i === 3 ? 0.3 * Math.abs(twitch) : 0), (m.deadSide || 1) * 0.3 * over + twitch * i * 0.3]);
  for (const { R } of monsterEvents(m, 'sand', 14, u > 0.8 && u < 1.2)) m.game?.fx?.emit?.(m.x + (R() - 0.5) * 1.8, m.y + 0.1, m.z + (R() - 0.5) * 1.8, 0, 0.7 + R(), 0, 0xc8a878, 0.08, 0.6, 1);
}

const LOOK = {
  unit: U, bones: VIPER_BONES, fists: false, kind: DUSTVIPER_KIND, held: 'sword', shield: 'buckler', skirts: 'skirts', skirtTop: -1, jaw: JAW, burns: true,
  weapon: { grip: -0.05 }, gait: { stride: 0.98, lift: 0.13, wide: 0.02 },
  extra(p, hang) {
    p.hood = hang(p.head, [0, 0, 0], 'hood');
    p.tongue = hang(p.jaw, [0, 0.2, 5.4], 'tongue');
    p.tail = TAIL.long.reduce((list, _, i) => [...list, hang(i ? list[i - 1] : p.hip, i ? [0, 0, -TAIL.long[i - 1]] : TAIL.at, `tail${i}`)], []);
  },
};
export function buildDustviper() {
  const model = buildMan(dustviperForm(), LOOK);
  model.edge = [SWORD.from * U, SWORD.point * U];
  model.fire.toneMapped = false;
  const { parts: p } = model;
  p.hood.scale.set(0.76, 1, 1.12);
  p.tongue.visible = false;
  p.tail.forEach((o, i) => { o.rotation.x = REST[i]; });
  return model;
}
