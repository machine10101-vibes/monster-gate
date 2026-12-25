import * as THREE from 'three';
import { DARKSYCLE, darksycleForm } from './darksycleForm.js';
import { buildDragon, litFrom } from './dragonBody.js';
import { WAYS } from './dragonMoves.js';
import { monsterEvents } from './monsterDice.js';

/**
 * The Darksycle Dragon: graphite plated body, violet wings on dark finger bones, a blue crystal crest, antlers and tail
 * blade, and a glowing heart. Matches docs/reference/darksycle-dragon.jpg. His pieces are carved in
 * src/entities/darksycleForm.js and hung together in src/entities/dragonBody.js; here is what is his own in how he moves
 * (src/entities/dragonMoves.js).
 */
const { sin, cos } = Math;

const DUSK_WAYS = {
  ...WAYS,
  own: { slash: ['lash', 0.38], sickle: ['spit', 0.65], gloom: ['spit', 0.95] },
  /** The crystal in him breathes with him, and swells as he gathers. */
  light(m, p, { breath, gather, t }) {
    const [hide, sail] = p.mats;
    hide.userData.glow.value = 0.3 + breath * 0.05 + gather * 0.8 + (m.enraged ? 0.16 + 0.08 * sin(t * 5) : 0);
    sail.userData.glow.value = 0.3 + gather * 0.25;
    p.glowMats[0].color.setScalar(0.94 + breath * 0.06 + gather * 0.25);
  },
  out(p, flick, dim) {
    p.mats[0].userData.glow.value = 0.03 + 0.5 * flick;
    p.mats[1].userData.glow.value = 0.05 + 0.28 * dim;
    p.glowMats[0].color.setScalar(0.1 + 0.9 * flick);
  },
  /** What gathers at his mouth, and falls from his wings in the air. */
  seen(m, { gather, aloft }) {
    const g = m.game;
    const motes = monsterEvents(m, 'gather', 40, gather > 0);
    if (gather > 0) {
      const [x, y, z] = [m.x + sin(m.yaw) * 3.6, m.y + m.hover + 3.4, m.z + cos(m.yaw) * 3.6];
      g.vfx.glowNow(x, y, z, 0x3a90ff, 0.6 + gather * 2.2, 0.9);
      for (const { R } of motes) {
        if (R() >= gather) continue;
        const a = R() * Math.PI * 2;
        g.fx.emit(x + cos(a) * 0.9, y + sin(a) * 0.9, z, -cos(a) * 2.2, -sin(a) * 2.2, 0, [0x3a90ff, 0xc6e6ff][R() < 0.5 ? 0 : 1], 0.08, 0.38, 0);
      }
    }
    for (const { R } of monsterEvents(m, 'wingdust', 16, aloft)) g.fx.emit(m.x + (R() - 0.5) * 7, m.y + m.hover + 1.2, m.z + (R() - 0.5) * 4, 0, -1.2, 0, [0x4c97e8, 0x9258e4][R() < 0.5 ? 0 : 1], 0.08, 0.5, 0);
  },
};

export function buildDarksycleDragon() {
  const crystal = (opts) => litFrom('b', 'r', [0.1, 0.42], 0.3, opts);
  return buildDragon({ form: darksycleForm(), frame: DARKSYCLE, ways: DUSK_WAYS, hide: crystal(), sail: crystal({ side: THREE.DoubleSide }) });
}
