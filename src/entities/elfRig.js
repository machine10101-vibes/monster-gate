import { lerp, ramp, soon } from './beastMoves.js';
import { ELF_BONES, ELF_U } from './elfForm.js';
import { poseFoot } from './footfall.js';
import { buildMan, drift, swing } from './man.js';

/**
 * What the dark elves have in common over the kit's man (src/entities/man.js): the joints of the elf in src/entities/elfForm.js,
 * the light on them, and how hair, a cloak and the pieces on their shoulders hang.
 */
const { min, max } = Math;

/** `look` as buildMan's, and `at`: where the pieces that are his own hang; `edge`: from where to where along his weapon it strikes, up from his fist. */
export function buildElf(form, { at, extra, edge = null, ...look }) {
  const model = buildMan(form, {
    unit: ELF_U, bones: ELF_BONES, burns: true, jaw: at.jaw, ...look,
    extra(p, hang) {
      for (const [s, k] of [[-1, 'L'], [1, 'R']]) if (at.ear) p[`ear${k}`] = hang(p.head, [at.ear[0] * s, at.ear[1], at.ear[2]], `ear${k}`);
      extra?.(p, hang);
    },
  });
  if (edge) model.edge = edge.map((v) => v * (look.unit || ELF_U));
  lit(model, 0.9);
  return model;
}
/** Seconds on World 1's clock, a little apart for each of them: the same on every screen, whatever state he is in. */
export const clock = (m) => (m.t || 0) + (m.phase || 0);
/** How brightly what is lit on him burns: 1 is as it is painted. */
export function lit(model, k) {
  model.fire.color.setRGB(k, k, k);
}
/** The light on him gathers with a blow (`s` seconds from its landing, `wind` its windup) and flares as it lands. */
export function gather(m, dt, s, wind) {
  const up = s == null ? 0 : s < 0 ? ramp(-wind, -0.05, s) : 1 - ramp(0, 0.45, s);
  const to = (/^(idle|wander)$/.test(m.state || 'idle') ? 0.78 : 0.95) + 0.85 * up;
  m.fire = lerp(m.fire ?? to, to, soon(dt, up ? 16 : 4));
  lit(m.model, m.fire * (1 + 0.07 * Math.sin(clock(m) * 2.3)));
}

/** And goes out of him as he falls. */
export function fade(m, dt) {
  m.fire = (m.fire ?? 0.9) * (1 - soon(dt, 2.2));
  lit(m.model, 0.16 + m.fire);
}

/** What hangs from him this frame: his hair and his cloak, and the pieces on his shoulders that go half way with his arms. Returns the drift of them. */
export function trappings(m, dt, C, { cloak = null, tail = null } = {}) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  const lean = p.hip.rotation.x + p.body.rotation.x;
  if (p.cloak) swing(m, 'cloak', p.cloak, dt, { x: max(-0.95, min(0.7, -lean * 0.9 + max(0, fb) * 0.9 + 0.03)), z: max(-0.4, min(0.4, lr * 0.8 - (p.hip.rotation.z + p.body.rotation.z) * 0.9)), stiff: 50, damp: 7, ...cloak });
  if (p.tail) swing(m, 'tail', p.tail, dt, { x: fb * 0.9 - (p.head.rotation.x + lean) * 0.55, z: lr * 1.5 - p.head.rotation.z, stiff: 58, damp: 5, ...tail });
  for (const [cap, arm] of [[p.capL, p.armL], [p.capR, p.armR]]) if (cap) cap.quaternion.identity().slerp(arm.quaternion, 0.42);
  return [fb, lr];
}

/** Off the ground, `up` of the length of his leg, with his feet drawn up under him by `tuck` and their toes hanging; `spin`: how far round he has gone (`m.spun`, which src/entities/monsters.js turns him by). */
export function leap(m, up, { tuck = 0.18, spin = 0 } = {}) {
  const { fighter: F } = m.model;
  m.spun = spin;
  if (!(up > 0.001)) return;
  const { sp } = m.fighting;
  F.base.position.y += up * F.H;
  for (const i of [0, 1]) poseFoot(m.model, i, sp[`x${i}`] * F.H, (up + tuck * min(1, up * 4)) * F.H, sp[`z${i}`] * F.H * (1 - min(0.5, up)), 0.5);
}
/** A long strip hung in links from him: each follows the one before it, a little later, and flaps as he goes. `rest`: how each hangs. */
export function stream(m, key, links, dt, { back = 0, side = 0, least = -9, rest = [], flap = 0, at = 0 } = {}) {
  links.forEach((o, i) => {
    const beat = Math.sin(clock(m) * (flap > 0.3 ? 9 : 4) + at - i * 1.15) * (0.03 + 0.16 * flap);
    const x = i ? back * 0.12 + beat : max(least, back + beat);
    swing(m, `${key}${i}`, o, dt, { x, z: (i ? 0.3 : 1) * side + beat * 0.5, stiff: 60 - i * 14, damp: 6 - i, rest: [rest[i] || 0, 0, 0] });
  });
}
