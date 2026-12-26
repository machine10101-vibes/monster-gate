import { clamp } from './beastMoves.js';
import { DWARF_BONES, DWARF_U } from './dwarfForm.js';
import { clock, lit } from './elfRig.js';
import { buildMan, drift, swing } from './man.js';

/**
 * What the dark dwarves have in common over the kit's man (src/entities/man.js): the joints of the dwarf in
 * src/entities/dwarfForm.js, a roll in the walk, and how a beard, the iron on their shoulders and what hangs from the belt
 * swing.
 */
const { max, min, sin } = Math;

/** `look` as buildMan's, and `at`: where the pieces that are his own hang; `edge`: from where to where along his weapon it strikes, up from his fist. */
export function buildDwarf(form, { at, extra, edge = null, ...look }) {
  const model = buildMan(form, {
    unit: DWARF_U, bones: DWARF_BONES, burns: true, fists: true, jaw: at.jaw, ...look,
    gait: { stride: 0.95, lift: 0.13, swing: 0.8, wide: 0.05, ...look.gait },
    extra(p, hang) {
      if (at.beard) p.beard = hang(p.jaw, at.beard, 'beard');
      for (const [s, k] of [[-1, 'L'], [1, 'R']]) if (at.cap) p[`cap${k}`] = hang(p.body, [at.cap[0] * s, at.cap[1], at.cap[2]], `pauldron${k}`);
      extra?.(p, hang);
    },
  });
  if (edge) model.edge = edge.map((v) => v * DWARF_U);
  lit(model, 0.9);
  return model;
}

/** What hangs from him this frame. `C`: how he carries himself (src/entities/beastMoves.js). Returns the drift of the air and his steps. */
export function hangings(m, dt, C) {
  const p = m.model.parts;
  const [fb, lr] = drift(m, C, clock(m));
  if (p.beard) {
    // It hangs straight down before him when he bends, but never into his chest.
    const lean = p.hip.rotation.x + p.body.rotation.x + p.head.rotation.x;
    const most = 0.02 - p.head.rotation.x - (p.jaw?.rotation.x || 0);
    swing(m, 'beard', p.beard, dt, { x: clamp(-lean * 0.8 - (p.jaw?.rotation.x || 0) * 0.7 + fb * 0.35, -0.9, min(0.16, most)), z: clamp(lr * 0.9 - p.head.rotation.z, -0.35, 0.35), stiff: 62, damp: 6 });
    p.beard.rotation.x = min(p.beard.rotation.x, most);
  }
  const jolt = C.pace * max(0, sin(C.a * 2)) ** 3 * 0.06 + clamp((m.fighting?.sag.v || 0) * 0.02, -0.08, 0.08);
  for (const [cap, arm, k] of [[p.capL, p.armL, 1], [p.capR, p.armR, -1]]) if (cap) {
    cap.quaternion.identity().slerp(arm.quaternion, 0.4);
    cap.rotateZ(k * jolt);
  }
  return [fb, lr];
}
