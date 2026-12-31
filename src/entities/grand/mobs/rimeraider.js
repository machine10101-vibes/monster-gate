import { Vector3 } from 'three';
import { clamp, ramp, soon } from '../../beastMoves.js';
import { clock, trappings } from '../../elfRig.js';
import { buildMan, stance } from '../../man.js';
import { monsterEvents } from '../../monsterDice.js';
import { letFall } from '../letFall.js';
import { AXE, RAID_AT, RAID_BONES, RAID_U, raiderForm } from '../raiderForm.js';

/**
 * How a Rimewake Raider goes about it (his body is src/entities/grand/raiderForm.js). He went down with his axe in his hand and he comes up with
 * it: across him from behind his shoulder; up over the helm and down, with all the weight of the water in it; or the shield first, flat in your
 * face, and the axe after it. Left alone he beats time on the rim of his shield, and rows, with nothing in his hands and nothing under him; and
 * stops, and looks up, where the light used to be. Struck down, he goes to his knees and over, and what was holding him together goes out.
 */
const { max, min, PI, sin } = Math;
const U = RAID_U;
const within = (a, b, c, d) => (u) => ramp(a, b, u) * (1 - ramp(c, d, u));
const blend = (k, a, b) => { const o = {}; for (const q in b) o[q] = a[q] + (b[q] - a[q]) * k; return o; };

const CALM = stance({ lean: 0.24, twist: 0.06, turn: 0.04, crouch: 0.05, rx: 0.1, ry: 0, rz: 0.3, re: -0.62, rb: 0.42, ra: 0.12, rr: 0, lx: -0.1, ly: 0.35, lz: 0.4, le: -1.05, sy: -0.62, sp: 0.06, sr: 0, x0: -0.07, z0: 0.08, x1: 0.08, z1: -0.07, hx: -0.02 });
const UP = stance({ lean: 0.34, twist: 0.42, turn: 0.26, crouch: 0.13, rx: 0.1, ry: 0, rz: 0.62, re: -1.5, rb: -0.95, ra: 0.26, rr: 0, lx: -0.85, ly: 0.5, lz: 0.2, le: -1.05, sy: -0.12, sp: 0.02, x0: -0.07, z0: 0.26, x1: 0.1, z1: -0.24, hx: 0.06 }, CALM);

/* ------------------------------ what he gets up to, by how far into it he is, 0 to 1 ------------------------------ */

/** The beat he keeps: twice, and twice, and once more. */
export const BEATS = [0.3, 0.38, 0.52, 0.6, 0.76];
const drums = within(0.1, 0.22, 0.84, 0.95);
const knock = (u) => BEATS.reduce((k, a) => max(k, ramp(a - 0.045, a, u) * (1 - ramp(a, a + 0.05, u))), 0);
const DRUM = { lean: 0.3, twist: -0.12, rx: -0.62, ry: 0.2, rz: 0.12, re: -1.5, rb: -0.5, ra: -0.85, rr: 0.4, lx: -0.7, ly: 0.35, lz: 0.2, le: -1.3, sy: 0.25, sp: -0.1, hx: 0.12 };
/** Three strokes: his arms go out before him with his back after them; and home. */
const rows = within(0.06, 0.18, 0.86, 0.96);
const stroke = (u) => 0.5 - 0.5 * sin((u - 0.18) * PI * 2 * 4.4 + PI / 2);
const REACH = { lean: 0.62, twist: 0, turn: 0, crouch: 0.2, rx: -0.95, ry: 0.1, rz: 0.05, re: -0.35, rb: 0.5, ra: -0.1, lx: -0.95, ly: 0.1, lz: 0.05, le: -0.5, sy: -0.5, sp: 0.5, hx: 0.2 };
const HAUL = { lean: 0.02, twist: 0, turn: 0, crouch: 0.2, rx: 0.2, ry: 0.1, rz: 0.28, re: -1.75, rb: 0.2, ra: 0.1, lx: 0.1, ly: 0.2, lz: 0.3, le: -1.8, sy: -0.8, sp: 0.3, hx: -0.08 };
/** Up, to where the light was; and he shakes his head at it. */
const looks = within(0.14, 0.3, 0.7, 0.86);
const LOST = { lean: -0.02, crouch: 0.03, hx: -0.72, lx: 0.05, le: -0.7, sy: -0.9 };

export const RAID_KIND = {
  calm: CALM, up: UP, plain: ['side', 'lunge', 'overhead'],
  run: { lean: 0.44, crouch: 0.1, rx: 0.3, re: -1.2, rb: -0.5 },
  habits: [
    ({ into: u }) => { const [k, b] = [drums(u), knock(u)]; return { ...blend(k, CALM, { ...DRUM, re: DRUM.re + 0.3 * (1 - b), rz: DRUM.rz + 0.8 * (1 - b), ra: DRUM.ra + 1.1 * (1 - b), rb: DRUM.rb - 0.5 * (1 - b) }), roll: 0.04 * b * k }; },
    ({ into: u }) => { const s = stroke(u); return { ...blend(rows(u), CALM, blend(s, REACH, HAUL)), hz: 0.05 * sin(u * 28) * rows(u) }; },
    ({ into: u }) => { const k = looks(u); return { ...blend(k, CALM, LOST), hy: 0.32 * k * sin(ramp(0.3, 0.66, u) * PI * 2), hz: 0.12 * k }; },
  ],
  blows: {
    // From behind his shoulder, right across him.
    side: [
      stance({ lean: 0.2, twist: 1.05, turn: 0.46, crouch: 0.17, rx: -0.2, ry: 0, rz: 1.25, re: -1.7, rb: -0.7, ra: 1.5, rr: 1.3, lx: -1.0, ly: 0.5, lz: 0.1, le: -0.8, sy: 0.06, z0: 0.3, z1: -0.28, hx: 0.04 }, UP),
      stance({ lean: 0.42, tip: 0.08, twist: -0.82, turn: -0.36, crouch: 0.23, rx: -1.15, ry: 0, rz: -0.35, re: -0.4, rb: 0.16, ra: -0.75, rr: 1.45, lx: 0.3, ly: 0.2, lz: 0.75, le: -0.7, sy: -1.2, z0: 0.12, z1: 0.26, hx: 0.04 }, UP), { swing: 0.21, late: 0.08, past: 0.14, hold: 0.3, back: 0.55 },
    ],
    // The shield, flat in your face; and the axe over the top of it.
    lunge: [
      stance({ lean: 0.5, tip: 0.12, twist: 0.62, turn: 0.3, crouch: 0.2, fwd: 0.1, rx: -0.7, ry: -0.3, rz: 1.3, re: -1.95, rb: -2.0, ra: 0.3, rr: 0, lx: -1.5, ly: 0.12, lz: 0.02, le: -0.1, sy: 0.1, sp: -0.1, z0: 0.44, z1: -0.36, hx: 0.12 }, UP),
      stance({ lean: 0.56, tip: 0.16, twist: -0.34, turn: -0.16, crouch: 0.25, fwd: 0.05, rx: -1.0, ry: 0, rz: -0.05, re: -0.3, rb: 0.42, ra: -0.12, rr: 0, lx: 0.25, ly: 0.2, lz: 0.85, le: -0.95, sy: -1.0, z0: 0.02, z1: 0.42, hx: -0.02 }, UP), { swing: 0.17, late: 0.02, past: 0.08, hold: 0.32, back: 0.55 },
    ],
    // Up over his helm, and down.
    overhead: [
      stance({ lean: -0.14, tip: -0.06, twist: 0.3, turn: 0.08, crouch: 0.03, rx: -2.5, ry: 0, rz: 0.3, re: -0.75, rb: -2.2, ra: 0, rr: 0, lx: -0.45, ly: 0.2, lz: 0.8, le: -0.9, sy: -0.7, z0: 0.2, z1: -0.18, hx: -0.14 }, UP),
      stance({ lean: 0.72, tip: 0.22, twist: -0.24, turn: -0.08, crouch: 0.32, rx: -0.85, ry: 0, rz: -0.08, re: -0.22, rb: 0.95, ra: 0, rr: 0, lx: 0.35, ly: 0.2, lz: 0.75, le: -0.8, sy: -0.95, z0: 0.46, z1: -0.36, hx: -0.16 }, UP), { swing: 0.2, late: 0, past: 0.05, hold: 0.4, back: 0.55 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.34, turn: 0.12, crouch: 0.12, rx: 0.3, rz: 0.85, re: -0.9, rb: 0.2, ra: 0.6, lx: -0.9, ly: 0.3, lz: 0.75, le: -0.9, sy: -0.4, sp: -0.4, z0: 0.18, z1: -0.34, hx: -0.34, hy: 0.24, hz: 0.18 }, CALM),
  beat: { breaths: 0.9, every: 7, slouch: 0.05 },
  each(m, dt, C, s, wind) {
    const B = (m.rime ||= { light: 0.7 });
    trappings(m, dt, C);
    const calm = /^(idle|wander)$/.test(m.state || 'idle');
    const up = s == null ? 0 : s < 0 ? ramp(-wind, -0.05, s) : 1 - ramp(0, 0.4, s);
    B.light += ((calm ? 0.7 : 1) + 0.5 * up - B.light) * soon(dt, 6);
    m.model.fire.color.setScalar(B.light * (1 + 0.1 * sin(clock(m) * 2.1)) * (1 - 0.7 * clamp(C.hk || 0, 0, 1)));
    sheds(m, C, s);
  },
  fall: { way: 1, knees: 0.75, down: 1.35, gone: 4, drop: { from: 0.34, to: [0.95, 0.3], turn: 0.7 } },
  fallen(m, dt, u) {
    m.model.fire.color.setScalar(max(0.02, (1 - ramp(0.5, 1.7, u)) * (0.8 + 0.2 * sin(u * 31))));
    const p = m.model.parts;
    p.cloak.rotation.x += (-0.08 - p.cloak.rotation.x) * soon(dt, 5);
    // His shield rolls off his arm, and lies down with its face to the sky.
    letFall(m, 'shield', p.shield, u, { from: 0.55, long: 0.62, to: [-0.86, 0.085, 0.42], turn: [-PI / 2, 0.7, 0], over: 0.08, rock: 0.3 });
    const once = (key, when) => u >= when && !(m.rimeEnd ||= {})[key] && (m.rimeEnd[key] = true);
    if (once('down', 1.25)) { p.body.getWorldPosition(_v); m.game?.fx?.dust?.(_v.x, m.y, _v.z, 12, 2.2, 0xc4dae6); m.game?.vfx?.debris?.(_v.x, _v.y, _v.z, { color: CHIPS, count: 12, speed: 2.4, up: 3, size: [0.05, 0.14], life: 1.6 }); }
  },
};

const _v = new Vector3();
const CHIPS = [0xdcf6ff, 0x9fdcf4, 0x62aece];
function sheds(m, C, s) {
  const g = m.game;
  if (!g?.fx?.emit) return;
  const p = m.model.parts;
  const at = (o, x, y, z) => o.localToWorld(_v.set(x * U, y * U, z * U));
  // It drips off him where he stands, and he leaves a little of the ice behind him where he goes.
  for (const { R } of monsterEvents(m, 'drips', 1.6 + 5 * C.pace)) { at(p.shield, (R() - 0.5) * 16, -13, 2.4); g.fx.emit(_v.x, _v.y, _v.z, 0, -0.3, 0, CHIPS[(R() * 3) | 0], 0.03 + 0.03 * R(), 0.8, 7); }
  for (const { R } of monsterEvents(m, 'breath', 1.3)) { at(p.head, 0, 1.6, 6); g.fx.emit(_v.x, _v.y, _v.z, sin(m.vyaw || 0) * 0.5 + (R() - 0.5) * 0.2, 0.12, Math.cos(m.vyaw || 0) * 0.5, 0xb8d8e4, 0.07, 1, -0.05); }
  const hurt = clamp(C.hk || 0, 0, 1);
  for (const { R } of monsterEvents(m, 'chips', 50, hurt > 0.5)) { at(p.body, (R() - 0.5) * 12, 6 + 6 * R(), 6); g.fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 3, 1 + 2 * R(), (R() - 0.5) * 3, CHIPS[(R() * 3) | 0], 0.05 + 0.04 * R(), 0.6, 8); }
  if (s == null || s < 0 || s > 0.3 || m.struckN === m.stateN) return;
  m.struckN = m.stateN;
  at(p.hand, 0, 14, 5);
  g.vfx?.debris?.(_v.x, _v.y, _v.z, { color: CHIPS, count: 6, speed: 3, up: 2.6, size: [0.04, 0.11], life: 1.2 });
}

export function buildRimeRaider() {
  const model = buildMan(raiderForm(), {
    unit: U, bones: RAID_BONES, burns: true, fists: true, kind: RAID_KIND, held: 'axe', shield: 'shield', skirts: 'skirts', skirtTop: -1,
    weapon: { grip: 0.2 }, hem: { stiff: 58, damp: 6.5, wide: 0.17, long: { shin: 3.4 * U, room: 0.06 } }, cloths: { cloak: { top: -2, stiff: 40, damp: 6, behind: true } }, gait: { stride: 0.94, lift: 0.14, wide: 0.05 },
    extra(p, hang) { p.cloak = hang(p.body, RAID_AT.cape, 'cape'); },
  });
  model.fire.toneMapped = false;
  model.edge = [AXE.from * U, AXE.to * U];
  return model;
}
