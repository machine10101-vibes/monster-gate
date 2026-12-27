import { CYCLOPS_HURLER_SCALE } from '../data/cyclopsKing.js';
import { cyclopsHurlerForm } from './cyclopsHurlerForm.js';
import { hangForm } from './formRig.js';

let rig = null;
/** The One-Eyed Hurler's boulder in the air: the very one that was in his hand, as big as it was there, turning over as it flies (`turnBolt`). */
export function hurledStone(g) {
  const stone = (rig ||= hangForm(cyclopsHurlerForm(), 1)).joint(g, [0, 0, 0], 'rock');
  stone.name = 'tumbler';
  stone.scale.setScalar(CYCLOPS_HURLER_SCALE);
}
