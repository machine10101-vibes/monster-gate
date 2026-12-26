import { Vector3 } from 'three';
import { clamp, lerp, ramp, smooth, soon } from './beastMoves.js';
import { fallApart } from './boneFall.js';
import { dropHeld } from './fighterMoves.js';
import { buildMan, drift, stance, swing } from './man.js';
import { MAN_U } from './manForm.js';
import { monsterEvents } from './monsterDice.js';
import { BORE, KING_BODY, MATCHES, MUZZLE, pirateKingForm } from './pirateKingForm.js';

/**
 * How Captain Blacktide goes about it (his body is src/entities/pirateKingForm.js, the way any man moves src/entities/man.js, and
 * what each attack does src/entities/pirateKingAI.js). He walks his deck as if it still sailed, the blunderbuss laid back on his
 * shoulder and his chest out; when he has seen you it comes down and looks at you from his hip. He cuts from over his head, goes
 * right round on one heel with the blade held out, fires with a straight arm, boards you behind the point, signs to his grenadoes
 * with a shot at the sky, and with the tide in him puts the cutlass into the deck up to the kraken.
 */
const { sin, max, PI } = Math;
const U = MAN_U;

const CALM = stance({ lean: -0.06, twist: 0.12, turn: 0.08, crouch: 0.02, rx: -0.1, rz: 0.24, re: -1.1, rb: -0.55, ra: 0.12, lx: 0.07, ly: -0.12, lz: 0.31, le: -2.05, sp: -0.55, sr: 0.3, x0: -0.05, z0: 0.12, x1: 0.08, z1: -0.08, hx: -0.02 });
const UP = stance({ lean: 0.12, twist: 0.3, turn: 0.2, crouch: 0.09, rx: -0.5, rz: 0.4, re: -1.25, rb: -0.6, ra: 0.3, lx: 0.2, ly: -0.1, lz: 0.24, le: -1.3, sp: 1.4, sr: 0, x0: -0.06, z0: 0.24, x1: 0.09, z1: -0.22, hx: 0.04, hy: -0.18 }, CALM);
/** What the blunderbuss does while the blade is at work: held out of the way, its mouth up. */
const ASIDE = { lx: 0.3, lz: 0.9, le: -1.2, sp: 0.5, sr: 0.5 };

const high = stance({ lean: -0.2, tip: -0.06, twist: 0.26, turn: 0.14, crouch: 0, rx: -2.9, rz: 0.2, re: -0.25, rb: -1.6, lx: 0.2, lz: 0.6, le: -1.5, sp: 0.2, sr: 0.4, z0: 0.16, z1: -0.14, jaw: 0.5, hx: -0.2 }, UP);
const point = stance({ lean: 0.26, tip: 0.08, twist: -0.34, turn: -0.1, crouch: 0.16, fwd: 0.08, rx: -1.5, rz: 0.1, re: -0.12, rb: 0.02, lx: 0.4, lz: 0.8, le: -1.2, sp: 0.4, sr: 0.5, z0: 0.34, z1: -0.3, jaw: 0.5, hx: 0, hy: 0.24 }, UP);
const half = stance({ lean: 0.05, twist: 0.04, turn: 0.02, crouch: 0.12, fwd: 0.05, rx: -2.3, rz: 0.2, re: -0.4, rb: -1.2, lx: 0.35, lz: 0.75, le: -1.3, sp: 0.35, sr: 0.5, z0: 0.3, z1: -0.26, jaw: 0.3, hx: -0.08 }, UP);
/** The Ghost Broadside, for src/entities/bossSpecialPoses.js: cutlass up ("Ready!"), and down for each row of guns. */
export const BROADSIDE = () => [[-1.3, null], [-0.72, high], [-0.12, high], [0.02, point, 'in'], [0.2, point], [0.32, half], [0.44, point, 'in'], [0.62, point], [0.74, half], [0.86, point, 'in'], [1.25, point], [1.85, null]];

export const KING_KIND = {
  calm: CALM, up: UP,
  run: { lean: 0.26, twist: 0.1, turn: 0, crouch: 0.07, rx: 0.05, rz: 0.4, re: -1.35, rb: -0.7, ra: 0.1, lx: -0.2, lz: 0.5, le: -1.7, sp: 0.5, sr: 0.2, hy: 0 },
  habits: [
    // He looks along the edge of the cutlass; he laughs at something nobody else heard; and he sights down the blunderbuss at the horizon.
    (C) => ({ rx: -1.35, rz: 0.1, re: -1.2, rb: -1.0, ra: -0.5, hy: 0.42, hx: 0.06 + 0.05 * sin(C.into * 11), hz: 0.12, twist: -0.1 }),
    (C) => ({ lean: -0.24 + 0.03 * sin(C.into * 46), hx: -0.4, jaw: 0.34 + 0.16 * sin(C.into * 46), rx: 0.15, rz: 0.62, re: -0.8, rb: -0.7 }),
    (C) => ({ lx: -1.42, lz: 0.5, le: -0.1, sp: 1.5, sr: 0, twist: 0.5, turn: 0.2, hy: -0.55 + 0.2 * sin(C.into * 6), hz: -0.14, hx: 0.04 }),
  ],
  blows: {
    // Up on his toes with the blade behind his head, and down with the whole of him after it.
    cleave: [
      stance({ lean: -0.26, tip: -0.08, twist: 0.42, turn: 0.2, crouch: -0.01, rx: -2.6, rz: 0.2, re: -0.8, rb: -2.7, ...ASIDE, lx: -0.6, z0: 0.3, u0: 0.1, z1: -0.2, jaw: 0.4, hx: -0.12 }, UP),
      stance({ lean: 0.66, tip: 0.2, twist: -0.4, turn: -0.16, crouch: 0.3, fwd: 0.08, rx: -1.1, rz: 0.05, re: -0.1, rb: 0.2, ...ASIDE, lx: 0.7, z0: 0.48, z1: -0.34, jaw: 0.5, hx: -0.12, hy: 0.2 }, UP), { swing: 0.2, late: 0.03, past: 0.06, hold: 0.32, back: 0.6 },
    ],
    // Wound up like a spring, and then right round on his left heel.
    sweep: [
      stance({ lean: 0.18, twist: 1.05, turn: 0.45, crouch: 0.22, rx: -0.6, rz: 0.9, re: -0.9, rb: -0.12, ra: 0.9, rr: 1.35, lx: -0.9, lz: 0.2, le: -1.1, sp: 0.5, sr: 0.3, z0: 0.2, z1: -0.24, hy: -0.7, jaw: 0.1 }, UP),
      stance({ lean: 0.12, twist: -0.25, turn: -0.1, crouch: 0.05, rx: -1.2, rz: 0.9, re: -0.1, rb: 0, ra: 0.9, rr: 1.35, lx: 0.1, lz: 1.2, le: -0.4, sp: 0.8, sr: 0.9, x0: 0.1, z0: 0.02, x1: 0.1, z1: -0.2, u1: 0.3, hy: 0.1, jaw: 0.5 }, UP), { swing: 0.2, late: 0, past: 0.04, hold: 0.44, back: 0.5 },
    ],
    // The blunderbuss out at the end of a straight arm, and it nearly takes the arm off him.
    shot: [
      stance({ lean: 0, twist: 0.8, turn: 0.45, crouch: 0.1, rx: 0.3, rz: 0.4, re: -1.3, rb: -0.7, ra: 0.3, lx: -1.46, lz: 0.75, le: -0.08, sp: 1.57, sr: 0, z0: 0.3, z1: -0.26, hx: 0.05, hy: -0.6, hz: -0.14 }, UP),
      stance({ lean: -0.24, tip: -0.06, twist: 1.1, turn: 0.52, crouch: 0.12, fwd: -0.08, rx: 0.5, rz: 0.6, re: -1.2, rb: -0.8, ra: 0.4, lx: -2.05, lz: 0.7, le: -0.6, sp: 0.7, sr: 0.1, z0: 0.26, z1: -0.36, hx: 0.02, hy: -0.5 }, UP), { swing: 0.03, late: 0, past: 0.07, hold: 0.2, back: 0.5 },
    ],
    // Drawn back to his hip with the point ahead, and then he is all point.
    board: [
      stance({ lean: 0.1, twist: 0.95, turn: 0.45, crouch: 0.26, fwd: -0.1, rx: -0.09, rz: 0.44, re: -2.05, rb: -0.16, rr: 0.4, lx: -1.1, lz: 0.3, le: -0.9, sp: 1.2, sr: 0, z0: 0.32, z1: -0.34, hy: -0.6, hx: 0.04, jaw: 0.1, ry: -0.69, ra: -0.36 }, UP),
      stance({ lean: 0.5, tip: 0.14, twist: -0.7, turn: -0.4, crouch: 0.18, fwd: 0.14, rx: -0.96, rz: 0.26, re: -1.53, rb: -0.15, rr: 0.4, lx: 0.9, lz: 0.7, le: -0.4, sp: 0.9, sr: 0.5, z0: 0.4, z1: -0.4, hy: 0.45, hx: -0.06, jaw: 0.5, ry: 0.26, ra: 0.38 }, UP), { swing: 0.14, late: 0, past: 0.04, hold: 0.56, back: 0.55 },
    ],
    // The mouth of it at the sky, and a look round at them all while the matches burn down.
    powder: [
      stance({ lean: -0.12, tip: -0.04, twist: -0.1, crouch: 0.02, rx: 0.1, rz: 0.75, re: -0.9, rb: -0.7, ra: 0.3, lx: -2.8, lz: 0.42, le: -0.2, sp: 0, sr: 0.12, z0: 0.12, z1: -0.1, hx: -0.12, jaw: 0.4 }, UP),
      stance({ lean: 0.2, tip: 0.06, twist: -0.2, turn: -0.06, crouch: 0.2, rx: 0.3, rz: 1.0, re: -0.7, rb: -0.6, ra: 0.5, lx: -2.2, lz: 0.85, le: -0.8, sp: -0.15, sr: 0.35, z0: 0.18, z1: -0.16, hx: 0.12, jaw: 0.5 }, UP), { swing: 0.04, late: 0, past: 0.08, hold: 0.3, back: 0.6 },
    ],
    // The cutlass turned over in his fist, point down, as high as he can reach; and into the deck.
    tide: [
      stance({ lean: -0.26, tip: -0.08, twist: 0.1, crouch: -0.01, rx: -1.88, rz: 0.35, re: -0.21, rb: 1.64, lx: -0.9, lz: 1.2, le: -0.7, sp: 0.2, sr: 0.7, z0: 0.12, z1: -0.12, hx: -0.4, jaw: 0.5, ry: -0.47, ra: -0.41 }, UP),
      stance({ lean: 0.52, tip: 0.24, twist: -0.1, crouch: 0.4, fwd: 0.02, rx: -0.95, rz: -0.42, re: -1.34, rb: 1.58, lx: -0.2, lz: 1.1, le: -0.7, sp: 0.3, sr: 0.8, z0: 0.34, z1: -0.34, hx: -0.3, jaw: 0.5, ry: -0.58, ra: -0.07 }, UP), { swing: 0.2, late: 0, past: 0.02, hold: 0.72, back: 0.7 },
    ],
  },
  stagger: stance({ lean: -0.2, twist: 0.4, turn: 0.16, crouch: 0.12, rx: -0.4, rz: 0.8, re: -0.8, rb: -0.5, ra: 0.4, lx: -0.8, lz: 0.9, le: -1.0, sp: 0.5, sr: 0.6, z0: 0.18, z1: -0.36, hx: 0.24, hy: 0.2, jaw: 0.5 }, UP),
  beat: { breaths: 1.5, every: 4.4, slouch: 0.06 },
  fall: { way: 1, flat: 0.4, knees: 0.75, down: 1.5, drop: { from: 0.35, to: [1.3, 0.7], turn: -0.5, over: PI / 2 } },
  each, fallen,
};

export function buildPirateKing() {
  const model = buildMan(pirateKingForm(), {
    kind: KING_KIND, held: 'cutlass', shield: 'gun', second: true, fists: true, skirts: 'skirts', skirtTop: -1.5, jaw: KING_BODY.jaw, bones: KING_BODY.bones, burns: true,
    cloths: { cape: { top: -2, wide: 0.5, stiff: 34, damp: 5.5, behind: true } },
    extra(p, hang) {
      const { bones: B, braids: [bx, by, bz] } = KING_BODY;
      p.hat = hang(p.head, KING_BODY.hat, 'hat');
      p.hat.scale.setScalar(1.12);
      p.plume = hang(p.hat, KING_BODY.plume, 'plume');
      p.braids = [-1, 1].map((s) => hang(p.jaw, [s * bx, by, bz], s < 0 ? 'braidL' : 'braidR'));
      p.pads = [-1, 1].map((s) => hang(p.body, [s * B.shoulder[0], B.shoulder[1], B.shoulder[2]], s < 0 ? 'padL' : 'padR'));
      p.cape = hang(p.body, KING_BODY.cape, 'cape');
      p.sash = hang(p.hip, KING_BODY.sash, 'sash');
      p.compass = hang(p.hip, KING_BODY.compass, 'compass');
    },
  });
  const { parts: p } = model;
  p.gun = p.shield;
  // Every one of his attacks is a stand he takes: his feet go where it has them.
  model.walk.busy = /wind|cleave|sweep|shot|board|powder|tide|broadside|recover|stagger/;
  // What a portrait of him is of: his face, not all of the hat.
  p.bust = p.head.children.find((o) => o.isMesh);
  model.fire.color.setScalar(0.8);
  return model;
}

/** Where the mouth of the blunderbuss is now, in the world. */
export const muzzleOf = (m, out = new Vector3()) => m.model.parts.gun.localToWorld(out.set(0, MUZZLE * U, (BORE - 0.4) * U));

/* ------------------------------------------------------------ what is his own ------------------------------------------------------------ */

const _v = new Vector3();
const bodyOf = (m) => (m.king ||= { hot: 0, fly: 0, tide: 0 });

/** How far round he is in the whirl, `s` seconds from its landing: a quarter as the blow lands. */
export const whirl = (s) => -2 * PI * smooth(clamp((s + 0.2) / 0.62, 0, 1));

function each(m, dt, C, s, wind, blow) {
  const { parts: p, fire } = m.model;
  const B = bodyOf(m);
  const t = m.t + (m.phase || 0);
  const calm = /^(idle|wander|stand)$/.test(m.state || 'idle');
  const [fb, lr] = drift(m, C, t);
  const round = s != null && blow === 'sweep' ? ramp(-0.15, 0.1, s) * (1 - ramp(0.36, 0.7, s)) : 0;
  const rush = s != null && blow === 'board' ? ramp(-0.05, 0.1, s) * (1 - ramp(0.5, 0.8, s)) : 0;

  /* The epaulettes go some of the way with his arms, and shake at each step. */
  const jolt = C.pace * max(0, sin(C.a * 2)) ** 3 * 0.05;
  p.pads.forEach((pad, i) => { pad.quaternion.identity().slerp((i ? p.armR : p.armL).quaternion, 0.3); pad.rotateZ((i ? -1 : 1) * jolt); });

  /* The two braids hang straight down from his chin however he holds his head, and swing. */
  const nod = p.hip.rotation.x + p.body.rotation.x + p.head.rotation.x + p.jaw.rotation.x;
  p.braids.forEach((b, i) => swing(m, `braid${i}`, b, dt, { x: clamp(-nod * 0.85 + max(0, fb) * 0.3 - 0.27 + rush * 0.5, -1.1, 0.5), z: clamp(-(p.head.rotation.z + p.body.rotation.z) + lr * 0.8 + (i ? 0.05 : -0.05) * (1 + 6 * round), -0.6, 0.6), stiff: 52 + i * 6, damp: 5 }));
  swing(m, 'plume', p.plume, dt, { x: 0.05 * sin(t * 2.1) - fb * 0.8 - 0.3 * rush - p.head.rotation.x * 0.3, z: 0.05 * sin(t * 1.6 + 1) + lr * 0.6, stiff: 40, damp: 4 });
  swing(m, 'sash', p.sash, dt, { x: fb * 0.8, z: lr * 1.2 - 0.5 * round, stiff: 46, damp: 5 });
  swing(m, 'compass', p.compass, dt, { x: fb * 0.9 - p.hip.rotation.x, z: -0.14 + lr - 0.6 * round, stiff: 60, damp: 4 });

  /* The cape stands out behind him as he goes, and flies as he whirls. */
  B.fly += (0.05 + 0.12 * C.pace * C.run + 0.6 * round + 0.2 * rush - B.fly) * soon(dt, 8);
  p.cape.rotation.x = B.fly;

  /* The tide in him: it lights his eyes and runs in the blade, more as he gathers a blow, and most when it has risen in him. */
  const half = m.enraged || m.hp < m.maxHp / 2 ? 1 : 0;
  B.tide += (half - B.tide) * soon(dt, 1.6);
  const gather = s != null && s < 0.12 ? ramp(-(wind || 0.6), 0, s) : 0;
  B.hot += (gather * (blow === 'tide' ? 1.5 : 0.6) - B.hot) * soon(dt, 9);
  fire.color.setScalar(0.72 + 0.08 * sin(t * 1.7) + 0.45 * B.tide + B.hot + (B.tide ? 0.06 * sin(t * 9) * B.tide : 0));
  if (m.game && !m.dead && m.state !== 'stand') smoke(m, calm);
}

/** The slow match in his hair smoulders. */
function smoke(m, calm) {
  const fx = m.game.fx;
  if (!fx?.emit) return;
  const bs = m.baseScale || 1;
  for (const { R } of monsterEvents(m, 'match', calm ? 5 : 9, true)) {
    const [x, y, z] = MATCHES[(R() * MATCHES.length) | 0];
    m.model.parts.head.localToWorld(_v.set(x * U, y * U, z * U));
    if (R() < 0.3) fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.3, 0.3 + R() * 0.3, (R() - 0.5) * 0.3, 0xffa030, 0.025 * bs, 0.5, 0.4);
    else fx.emit(_v.x, _v.y, _v.z, (R() - 0.5) * 0.12, 0.35 + R() * 0.2, (R() - 0.5) * 0.12, R() < 0.5 ? 0x8a8a90 : 0x5e5e66, 0.045 * bs, 1.1, -0.25);
  }
}

/** What falls with him: the blunderbuss out of his other hand, and the hat with the crown on it off his head. */
function fallen(m, dt, u, { over, side = 1 }) {
  const { parts: p, fighter: F, fire } = m.model;
  const k = soon(dt, 6);
  dropHeld(m, p.gun, dt, u, { from: 0.25, to: [-1.4, 0.5], turn: 0.7, over: PI / 2, weapon: F.second, as: 'droppedToo' });
  p.pads.forEach((pad, i) => pad.quaternion.identity().slerp((i ? p.armR : p.armL).quaternion, 0.3));
  p.braids.forEach((b, i) => { b.rotation.x += (lerp(0.2, -0.5, over) - b.rotation.x) * k; b.rotation.z += ((i ? 0.4 : -0.3) * over - b.rotation.z) * k; });
  p.sash.rotation.x += (0.1 * over - p.sash.rotation.x) * k;
  p.compass.rotation.x += (-0.2 * over - p.compass.rotation.x) * k;
  p.compass.rotation.z += (-0.6 * over - p.compass.rotation.z) * k;
  p.cape.rotation.x += (0.04 - 0.14 * over - p.cape.rotation.x) * k;
  m.lets ||= [{ o: p.hat, at: 1.0, v: [side * 0.7, 0.8, 1.3], spin: [2.2, 0, -side * 1.2], lie: 'side', bounce: 0.2, big: true }];
  fallApart(m, u, m.lets);
  // The tide goes out of him.
  fire.color.setScalar(max(0.04, 1.1 - 1.1 * ramp(0.6, 2.2, u)));
}
