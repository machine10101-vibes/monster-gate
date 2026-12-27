import { MeshBasicMaterial } from 'three';
import { CYCLOPS_HURLER_SCALE, STONESEER_SCALE } from '../data/cyclopsKing.js';
import { CYC_U } from './cyclopsForm.js';
import { cyclopsHurlerForm } from './cyclopsHurlerForm.js';
import { hangForm } from './formRig.js';
import { SEER_AT, stoneSeerForm } from './stoneSeerForm.js';

const rigs = {};
/** What the cyclopes throw, in the air: the very stone that was in the hand, as big as it was there, turning over as it flies (`turnBolt`). */
const STONES = {
  boulder(g) {
    const stone = (rigs.boulder ||= hangForm(cyclopsHurlerForm(), 1)).joint(g, [0, 0, 0], 'rock');
    stone.scale.setScalar(CYCLOPS_HURLER_SCALE);
    return stone;
  },
  // Mogra's, with its eye open.
  seer(g) {
    if (!rigs.seer) {
      const fire = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
      rigs.seer = hangForm(stoneSeerForm(), 1, undefined, fire);
    }
    const stone = rigs.seer.joint(g, [0, 0, 0], 'stone');
    rigs.seer.joint(stone, SEER_AT.sight.map((v) => v * CYC_U), 'sight');
    stone.scale.setScalar(STONESEER_SCALE);
    return stone;
  },
};
export function hurledStone(g, whose) {
  STONES[whose](g).name = 'tumbler';
}
